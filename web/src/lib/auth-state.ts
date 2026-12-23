/**
 * Login state shared by the login page, the reauthentication modal and
 * the router guards: Komodo Core's session-cookie `ExchangeForJwt`
 * redemption, the pending passkey / TOTP second factor, and the modal
 * Core's reauthentication `403` opens.
 */

import {
  extractUserIdFromJwt,
  isReauthenticationRequired,
  LOGIN_TOKENS,
  MoghAuthClient,
  Passkey,
  safeBackto,
  type LoginResponses,
  type ManageResponses,
  type RequestError,
} from "mogh_auth_client";
import { computed, readonly, ref } from "vue";

/** Re-exported so callers take the auth types from one place. */
export { LOGIN_TOKENS, type RequestError };

/** The `GetLoginOptions` answer. */
export type GetLoginOptionsResponse = LoginResponses["GetLoginOptions"];

/** The auth api of this Komodo Core (same origin, `/auth`). */
export const AUTH_BASE_URL =
  (import.meta.env?.VITE_KOMODO_HOST || window.location.origin) + "/auth";

/** The supporter api of this Komodo Core (same origin, `/supporter`). */
export const SUPPORTER_BASE_URL =
  (import.meta.env?.VITE_KOMODO_HOST || window.location.origin) + "/supporter";

/** A client of the auth api, sending `jwt` when given. */
export function authClient(jwt?: string) {
  return MoghAuthClient(AUTH_BASE_URL, jwt ? { jwt } : undefined);
}

/**
 * The `?backto=` of the current url, restricted to a same-origin path.
 * Falls back to `/` so a login never redirects off-site.
 */
export function backtoPath(): string {
  return safeBackto();
}

/** The user id carried by a jwt, or `undefined` when it has none. */
export function extractUserId(jwt: string | undefined): string | undefined {
  if (!jwt) return undefined;
  return extractUserIdFromJwt(jwt);
}

/**
 * A `/auth/login` request (local login, sign up, 2fa completion).
 * The cookie-less variant of `authClient().login`, so pages never
 * reach for the client factory themselves.
 */
export async function authLogin<T extends keyof LoginResponses>(
  type: T,
  params: unknown,
): Promise<LoginResponses[T]> {
  const login = authClient().login as (
    typeName: string,
    request: unknown,
  ) => Promise<unknown>;
  return (await login(type, params)) as LoginResponses[T];
}

/**
 * A `/auth/manage` request, sent with the current session token:
 * credentials, 2fa enrollment, api keys and signing keys all live here.
 */
export async function authManage<T extends keyof ManageResponses>(
  type: T,
  params: unknown,
): Promise<ManageResponses[T]> {
  const manage = authClient(LOGIN_TOKENS.jwt()).manage as (
    typeName: string,
    request: unknown,
  ) => Promise<unknown>;
  return (await manage(type, params)) as ManageResponses[T];
}
// ============== LOGIN OPTIONS ==============

export interface LoginOptions {
  local: boolean;
  registration_disabled: boolean;
  providers: GetLoginOptionsResponse["providers"];
  auto_redirect?: string;
}

export const loginOptions = ref<LoginOptions | undefined>(undefined);
export const loginOptionsError = ref<unknown>(undefined);
export const loginOptionsLoading = ref(false);
let loginOptionsPromise: Promise<LoginOptions | undefined> | undefined;

async function loadLoginOptions(force = false) {
  if (!force && loginOptions.value) return loginOptions.value;
  if (loginOptionsPromise && !force) return loginOptionsPromise;
  loginOptionsLoading.value = true;
  loginOptionsError.value = undefined;
  loginOptionsPromise = authClient()
    .login("GetLoginOptions", {})
    .then((options: LoginOptions) => {
      loginOptions.value = options;
      return options;
    })
    .catch((error: unknown) => {
      loginOptionsError.value = error;
      return undefined;
    })
    .finally(() => {
      loginOptionsLoading.value = false;
      loginOptionsPromise = undefined;
    });
  return loginOptionsPromise;
}

/** The enabled login methods of this Core, loaded once. */
export function useLoginOptions() {
  if (!loginOptions.value && !loginOptionsLoading.value) {
    void loadLoginOptions();
  }
  const options = readonly(loginOptions);
  return {
    options,
    /** Alias of `options`, for call sites that read the query shape. */
    data: options,
    error: readonly(loginOptionsError),
    loading: readonly(loginOptionsLoading),
    reload: () => loadLoginOptions(true),
    /** Alias of `reload`. */
    load: () => loadLoginOptions(true),
  };
}

// ============== AUTH STATE ==============

/**
 * SessionStorage marker written before an external login redirect. Core's
 * callback may not carry a readable `redeem_ready` parameter, so a fresh
 * marker in this tab is a fallback trigger for one `ExchangeForJwt`.
 * It only holds a timestamp — never a JWT, token or challenge.
 */
const EXTERNAL_LOGIN_MARKER = "ak_external_login_pending";
const EXTERNAL_LOGIN_TTL_MS = 10 * 60 * 1000;

/** Write the fallback marker just before leaving for an external login. */
export function markExternalLogin(): void {
  try {
    window.sessionStorage.setItem(
      EXTERNAL_LOGIN_MARKER,
      JSON.stringify({ at: Date.now() }),
    );
  } catch {
    // Storage may be unavailable (private mode / disabled cookies).
  }
}

/** Read and immediately clear the marker, returning `true` if still fresh. */
function takeFreshExternalLoginMarker(): boolean {
  let raw: string | null = null;
  try {
    raw = window.sessionStorage.getItem(EXTERNAL_LOGIN_MARKER);
    window.sessionStorage.removeItem(EXTERNAL_LOGIN_MARKER);
  } catch {
    return false;
  }
  if (!raw) return false;
  try {
    const at = (JSON.parse(raw) as { at?: unknown })?.at;
    return typeof at === "number" && Date.now() - at <= EXTERNAL_LOGIN_TTL_MS;
  } catch {
    return false;
  }
}

/**
 * Parse Core's second-factor callback parameters once, when this module
 * loads, so `jwtRedeemReady` / `totpPending` / `passkeyPending` have their
 * initial values before the first paint. `passkeyPending` carries no secret:
 * `LoginPage` owns the challenge and calls `setPasskeyChallenge`.
 */
// The single reason to attempt `ExchangeForJwt` on this page load. Both
// triggers are consumed here, once, so a later call never replays them.
const initialParams = new URLSearchParams(window.location.search);
const hasLoginError = initialParams.has("login_error");
const hasSecondFactorParam = initialParams.has("totp") || initialParams.has("passkey");
const freshMarker = takeFreshExternalLoginMarker();
const redeemTrigger: "query" | "marker" | "none" = hasLoginError || hasSecondFactorParam
  ? "none"
  : initialParams.get("redeem_ready") === "true"
    ? "query"
    : freshMarker
      ? "marker"
      : "none";

let initialTotpPending = false;
let initialPasskeyChallenge: unknown;
let initialPasskeyError: string | undefined;
if (initialParams.has("totp") && initialParams.get("totp") === "true") {
  initialTotpPending = true;
} else if (initialParams.has("passkey")) {
  try {
    initialPasskeyChallenge = JSON.parse(initialParams.get("passkey") ?? "");
  } catch {
    initialPasskeyError = "The passkey challenge could not be read.";
  }
}

/** Whether the login page may show: no `ExchangeForJwt` left to redeem. */
const jwtRedeemReady = ref(redeemTrigger === "none");

/** A passkey login waiting for its browser challenge. */
const passkeyPending = ref(Boolean(initialPasskeyChallenge));
/** A TOTP login waiting for its 6 digit code. */
const totpPending = ref(initialTotpPending);
/** The last login failure, for the login page to show. */
const authError = ref<string | undefined>(initialPasskeyError);
/** The username the pending second factor belongs to. */
const pendingUsername = ref<string | undefined>(undefined);

/** The parsed `?passkey=` challenge for `LoginPage` to start verification. */
export const initialPasskey = initialPasskeyChallenge;

export { jwtRedeemReady, passkeyPending, totpPending, authError, pendingUsername };

/*
 * The auth pages also rely on `setPending` / `setPasskeyChallenge` below; the
 * rest of the compatibility surface (`authLogin`, `backtoPath`,
 * `extractUserId`, `LOGIN_TOKENS`, `GetLoginOptionsResponse`) is declared at
 * the top of this module and re-used as-is.
 */

function setJwt(jwt: string) {
  LOGIN_TOKENS.add_and_change(jwt);
}

/** Drop the one-time callback trigger keys from `?query=`, keeping the rest. */
function clearRedeemQuery() {
  const params = new URLSearchParams(window.location.search);
  let changed = false;
  for (const key of ["redeem_ready", "totp", "passkey"]) {
    if (params.has(key)) {
      params.delete(key);
      changed = true;
    }
  }
  if (changed) {
    const query = params.toString();
    const url = window.location.pathname + (query ? `?${query}` : "") + window.location.hash;
    window.history.replaceState(window.history.state, "", url);
  }
}

// App setup and the login page share the same one-time exchange.
let redeemInFlight: Promise<boolean> | undefined;
let redeemRequested = false;
export async function redeemTokenIfPresent(): Promise<boolean> {
  if (redeemInFlight) return redeemInFlight;
  if (redeemRequested || redeemTrigger === "none") {
    clearRedeemQuery();
    if (!jwtRedeemReady.value) jwtRedeemReady.value = true;
    return false;
  }
  redeemRequested = true;
  redeemInFlight = exchangeForJwt().finally(() => {
    redeemInFlight = undefined;
  });
  return redeemInFlight;
}

async function exchangeForJwt(): Promise<boolean> {
  try {
    // Core 2.4.0 keeps the exchange state in an HttpOnly session cookie.
    const response = await authClient().login("ExchangeForJwt", {});
    setJwt(response.jwt);
    authError.value = undefined;
    return true;
  } catch (error) {
    authError.value =
      (error as { result?: { error?: string } })?.result?.error ??
      "The login token could not be redeemed.";
    return false;
  } finally {
    jwtRedeemReady.value = true;
    clearRedeemQuery();
  }
}

/** Clears the pending second factor and last login error. */
export function clearPendingAuth() {
  passkeyPending.value = false;
  totpPending.value = false;
  authError.value = undefined;
  pendingUsername.value = undefined;
}

/** The shared auth state, as the login page and router guards read it. */
export function useAuthState() {
  return {
    jwtRedeemReady: readonly(jwtRedeemReady),
    passkeyPending: readonly(passkeyPending),
    totpPending: readonly(totpPending),
    authError: readonly(authError),
    pendingUsername: readonly(pendingUsername),
    redeemTokenIfPresent,
    clearPendingAuth,
    /** Switches to the pending second factor the login answer asked for. */
    setPending: (kind: "totp" | "passkey") => {
      if (kind === "totp") totpPending.value = true;
      else passkeyPending.value = true;
    },
    /** Kicks off a passkey login and hands the built challenge to the caller. */
    setPasskeyChallenge: (challenge: unknown) =>
      startPasskeyLogin(challenge),
    /** Hands the browser challenge to a passkey login. */
    startPasskeyLogin,
    /** Completes the pending passkey login with the browser's answer. */
    completePasskeyLogin,
    /** Completes the pending TOTP login. */
    completeTotpLogin,
    /** Completes the pending TOTP login with a recovery code. */
    completeTotpRecoveryLogin,
    /** Logs in with a username and password. */
    loginLocalUser,
  };
}

/** The second factor the login page has to show, if any. */
export const secondFactorPending = computed(
  () => passkeyPending.value || totpPending.value,
);

async function completePasskeyLogin(credential: unknown) {
  const response = (await authClient().login("CompletePasskeyLogin", {
    credential: Passkey.credentialToJSON(credential as object | null | undefined),
  })) as { jwt: string };
  setJwt(response.jwt);
  passkeyPending.value = false;
  authError.value = undefined;
  return response.jwt;
}

function startPasskeyLogin(challenge: unknown) {
  passkeyPending.value = true;
  return Passkey.prepareRequestChallengeResponse(challenge);
}

async function completeTotpLogin(code: string) {
  const response = (await authClient().login("CompleteTotpLogin", {
    code,
  })) as { jwt: string };
  setJwt(response.jwt);
  totpPending.value = false;
  authError.value = undefined;
  return response.jwt;
}

async function completeTotpRecoveryLogin(code: string) {
  const response = (await authClient().login("CompleteTotpRecoveryLogin", {
    code,
  })) as { jwt: string };
  setJwt(response.jwt);
  totpPending.value = false;
  authError.value = undefined;
  return response.jwt;
}

async function loginLocalUser(username: string, password: string) {
  authError.value = undefined;
  pendingUsername.value = username;
  let response: {
    type: "Jwt" | "Passkey" | "Totp";
    data?: unknown;
  };
  try {
    response = (await authClient().login("LoginLocalUser", {
      username,
      password,
    })) as { type: "Jwt" | "Passkey" | "Totp"; data?: unknown };
  } catch (error) {
    authError.value =
      (error as { result?: { error?: string } })?.result?.error ??
      (error instanceof Error ? error.message : String(error));
    throw error;
  }
  if (response.type === "Jwt") {
    setJwt((response.data as { jwt: string }).jwt);
    pendingUsername.value = undefined;
    return { type: "Jwt" as const };
  }
  if (response.type === "Passkey") {
    passkeyPending.value = true;
    return {
      type: "Passkey" as const,
      challenge: Passkey.prepareRequestChallengeResponse(
        response.data as Record<string, unknown>,
      ),
    };
  }
  totpPending.value = true;
  return { type: "Totp" as const };
}

export {
  loginLocalUser,
  startPasskeyLogin,
  completePasskeyLogin,
  completeTotpLogin,
  completeTotpRecoveryLogin,
};

// ============== REAUTHENTICATION ==============

/**
 * Whether a failed request means the user has to log in again
 * (`403 Reauthentication required`): Core only accepts the credential
 * writes with a recent login.
 */
export function needsReauthentication(e: unknown): boolean {
  return isReauthenticationRequired(e);
}

const reauthOpen = ref(false);
let reauthResolve: ((value: boolean) => void) | undefined;
const reauthPending = ref<Promise<boolean> | undefined>(undefined);

/**
 * Opens the reauthentication modal and resolves once the user logged in
 * again (`true`) or cancelled (`false`). `useWrite` awaits it, so callers
 * can retry the write.
 */
export function handleReauthenticationRequired(e: unknown): boolean {
  if (!isReauthenticationRequired(e)) return false;
  if (!reauthOpen.value) {
    reauthOpen.value = true;
    reauthPending.value = new Promise<boolean>((resolve) => {
      reauthResolve = resolve;
    });
  }
  return true;
}

/** The reauthentication modal's controller. */
export function useReauthModal() {
  const resolve = (loggedIn: boolean) => {
    reauthOpen.value = false;
    reauthResolve?.(loggedIn);
    reauthResolve = undefined;
    reauthPending.value = undefined;
  };
  return {
    open: readonly(reauthOpen),
    /** Resolves with whether the user logged in again. */
    pending: readonly(reauthPending),
    resolveReauth: resolve,
    /** Aliases used by the modal component. */
    resolve,
    cancel: () => resolve(false),
    cancelReauth: () => resolve(false),
  };
}
