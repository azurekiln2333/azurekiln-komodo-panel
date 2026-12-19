<script setup lang="ts">
/**
 * AzureKiln split login page.
 *
 * Left: the `.login-story` brand panel — brand mark `Komodo · CONSOLE`,
 * eyebrow, headline and the `network-art` topology connecting Komodo
 * Core to Servers & periphery, Stacks & Docker and Swarm & CI/CD. No
 * marketing footer.
 *
 * Right: the `.login-main` panel — language (`简/繁/EN`) and theme
 * controls, lock emblem, eyebrow, and the form. Every Komodo `/auth/*`
 * login route is handled here, crossfaded by a single
 * `<Transition name="tab-fade">`:
 *
 *   local login → sign up → TOTP 2FA → recovery code → passkey
 *
 * plus the SSO side doors: a `?token=` redemption after an external
 * login, the provider buttons (`/auth/external/<slug>/login`) and the
 * `auto_redirect` provider.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import {
  Check,
  Eye,
  EyeOff,
  Fingerprint,
  Github,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  ScanLine,
  ShieldCheck,
  TriangleAlert,
} from "lucide-vue-next";
import { Button, IconButton, Segmented } from "@/ui";
import { useI18n, LOCALE_LABELS, LOCALES, type Locale } from "@/i18n";
import { useTheme } from "@/lib/theme";
import {
  LOGIN_TOKENS,
  authClient,
  authLogin,
  backtoPath,
  useAuthState,
  useLoginOptions,
  type LoginOptions,
} from "@/lib/auth-state";
import { Passkey, type RequestError } from "mogh_auth_client";

const { t, locale, setLocale } = useI18n();
const { mode, cycleTheme, resolved } = useTheme();

const props = withDefaults(
  defineProps<{
    /** The app name shown in the title (`KOMODO`). */
    appName?: string;
    /** Already authenticated: the page only waits for the redirect. */
    alreadyLoggedIn?: boolean;
    /** Called after a successful login (the hooks drop their cache). */
    onLogin?: () => void;
  }>(),
  { appName: "KOMODO" },
);

/** The step of the form currently shown. */
type View = "local" | "sign-up" | "totp" | "recovery" | "passkey";

const view = ref<View>("local");
const username = ref("");
const password = ref("");
const confirmPassword = ref("");
const signUpUsername = ref("");
const signUpPassword = ref("");
const totpCode = ref("");
const recoveryCode = ref("");
const showPassword = ref(false);
const busy = ref(false);
const error = ref("");
const notice = ref("");
const autoRedirected = ref(false);

const options = useLoginOptions();
const authState = useAuthState();

const loginOptions = computed(() => options.data.value ?? options.options.value);
const providers = computed<readonly LoginOptions["providers"][number][]>(
  () => loginOptions.value?.providers ?? [],
);
const localEnabled = computed(() => loginOptions.value?.local !== false);
const registrationDisabled = computed(
  () => loginOptions.value?.registration_disabled !== false,
);
const hasAnyLoginMethod = computed(
  () => localEnabled.value || providers.value.length > 0,
);

/** A short human label for a provider, falling back to its own name. */
function providerLabel(kind: string, name: string): string {
  if (kind === "Oidc") return name || t("auth.providerOidc");
  if (kind === "Github") return t("auth.providerGithub");
  if (kind === "Google") return t("auth.providerGoogle");
  return name;
}

/** The provider's icon, by kind. */
function providerIcon(kind: string) {
  if (kind === "Github") return Github;
  if (kind === "Oidc") return ShieldCheck;
  return KeyRound;
}

/** Rewrite the query without a key, so a reload can't replay it. */
function dropQueryParam(key: string) {
  const url = new URL(location.href);
  if (!url.searchParams.has(key)) return;
  url.searchParams.delete(key);
  history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
}

function messageOf(e: unknown): string {
  const status = (e as Partial<RequestError> | undefined)?.status;
  if (status === 401) return t("auth.errorInvalidCredentials");
  if (status === 429) return t("auth.errorRateLimited");
  if (status === 400) {
    const detail = (e as RequestError).result?.error ?? "";
    if (/exist/i.test(detail)) return t("auth.errorUserExists");
    if (/regist/i.test(detail)) return t("auth.errorSignUpDisabled");
    if (/totp|code/i.test(detail)) return t("auth.errorInvalidTotp");
    if (/recovery/i.test(detail)) return t("auth.errorInvalidRecovery");
    return detail || t("auth.errorGeneric");
  }
  const detail = (e as Partial<RequestError> | undefined)?.result?.error;
  return detail || t("auth.errorGeneric");
}

/** The login answer shape: a JWT, or the second factor that is due next. */
interface LoginAnswer {
  type: string;
  data?: { jwt?: string };
}

/** Finish a login: store the token and leave for `?backto=` (or `/`). */
function finishLogin(jwt: string) {
  LOGIN_TOKENS.add_and_change(jwt);
  authState.clearPendingAuth();
  props.onLogin?.();
  location.replace(backtoPath());
}

/** Store a pending 2FA challenge answered `Totp` / `Passkey`. */
function handleChallenge(response: LoginAnswer): boolean {
  if (response.type === "Totp") {
    view.value = "totp";
    authState.setPending("totp");
    totpCode.value = "";
    return true;
  }
  if (response.type === "Passkey") {
    authState.setPasskeyChallenge(response.data);
    view.value = "passkey";
    void loginWithPasskey(response.data);
    return true;
  }
  return false;
}

async function submitLocal() {
  if (busy.value) return;
  error.value = "";
  notice.value = "";
  if (!username.value) {
    error.value = t("auth.usernameRequired");
    return;
  }
  if (!password.value) {
    error.value = t("auth.passwordRequired");
    return;
  }
  busy.value = true;
  try {
    const response = await authLogin("LoginLocalUser", {
      username: username.value,
      password: password.value,
    });
    if (response.type === "Jwt") {
      finishLogin(response.data.jwt);
      return;
    }
    handleChallenge(response);
  } catch (e) {
    error.value = messageOf(e);
  } finally {
    busy.value = false;
  }
}

async function submitSignUp() {
  if (busy.value) return;
  error.value = "";
  if (!signUpUsername.value) {
    error.value = t("auth.usernameRequired");
    return;
  }
  if (!signUpPassword.value) {
    error.value = t("auth.passwordRequired");
    return;
  }
  if (signUpPassword.value.length < 8) {
    error.value = t("auth.passwordTooShort");
    return;
  }
  if (signUpPassword.value !== confirmPassword.value) {
    error.value = t("auth.passwordsMismatch");
    return;
  }
  busy.value = true;
  try {
    const response = await authLogin("SignUpLocalUser", {
      username: signUpUsername.value,
      password: signUpPassword.value,
    });
    finishLogin(response.jwt);
  } catch (e) {
    error.value = messageOf(e);
  } finally {
    busy.value = false;
  }
}

async function submitTotp() {
  if (busy.value) return;
  error.value = "";
  if (!/^\d{6}$/.test(totpCode.value.trim())) {
    error.value = t("auth.totpCodeInvalid");
    return;
  }
  busy.value = true;
  try {
    const response = await authLogin("CompleteTotpLogin", {
      code: totpCode.value.trim(),
    });
    finishLogin(response.jwt);
  } catch (e) {
    error.value = messageOf(e);
  } finally {
    busy.value = false;
  }
}

async function submitRecovery() {
  if (busy.value) return;
  error.value = "";
  if (!recoveryCode.value.trim()) {
    error.value = t("auth.errorInvalidRecovery");
    return;
  }
  busy.value = true;
  try {
    const response = await authLogin(
      "CompleteTotpRecoveryLogin",
      {
        code: recoveryCode.value.trim(),
      },
    );
    finishLogin(response.jwt);
  } catch (e) {
    error.value = messageOf(e);
  } finally {
    busy.value = false;
  }
}

/**
 * Answer a passkey challenge (`Passkey.prepareRequestChallengeResponse`)
 * and complete the login. Called both from the 2FA challenge handed back
 * by `LoginLocalUser` and from the "Sign in with a passkey" door, which
 * starts at `LoginLocalUser` with an empty username.
 */
async function loginWithPasskey(challenge: unknown) {
  busy.value = true;
  error.value = "";
  try {
    const credential = await navigator.credentials.get(
      Passkey.prepareRequestChallengeResponse(challenge),
    );
    if (!credential) throw new Error("cancelled");
    const response = await authLogin("CompletePasskeyLogin", {
      credential: Passkey.credentialToJSON(credential),
    });
    finishLogin(response.jwt);
  } catch (e) {
    const name = (e as { name?: string }).name;
    if (name === "NotAllowedError" || name === "AbortError") {
      error.value = t("auth.passkeyCancelled");
    } else if (name === "SecurityError" || !window.PublicKeyCredential) {
      error.value = t("auth.passkeyNotSupported");
    } else {
      error.value = messageOf(e) || t("auth.passkeyFailed");
    }
    view.value = "local";
    authState.clearPendingAuth();
  } finally {
    busy.value = false;
  }
}

/** Start a passkey login: `LoginLocalUser` with an empty username. */
async function startPasskeyLogin() {
  if (busy.value) return;
  if (!window.PublicKeyCredential) {
    error.value = t("auth.passkeyNotSupported");
    return;
  }
  busy.value = true;
  error.value = "";
  try {
    const response = await authLogin("LoginLocalUser", {
      username: "",
      password: "",
    });
    if (response.type === "Passkey") {
      authState.setPasskeyChallenge(response.data);
      view.value = "passkey";
      await loginWithPasskey(response.data);
      return;
    }
    if (response.type === "Jwt") {
      finishLogin(response.data.jwt);
      return;
    }
    error.value = t("auth.passkeyFailed");
  } catch (e) {
    error.value = messageOf(e) || t("auth.passkeyFailed");
  } finally {
    busy.value = false;
  }
}

/** Log in with an external provider (`/auth/external/<slug>/login`). */
function signInWith(provider: { slug: string }) {
  if (busy.value) return;
  authClient("").externalLogin(provider.slug);
}

const themeTitle = computed(() =>
  mode.value === "system"
    ? t("nav.themeSystem")
    : resolved.value === "dark"
      ? t("nav.themeDark")
      : t("nav.themeLight"),
);

const localeItems = computed(() =>
  LOCALES.map((value) => ({ value, label: LOCALE_LABELS[value] })),
);

/** Heading of the current view. */
const viewTitle = computed(() => {
  switch (view.value) {
    case "sign-up":
      return t("auth.signUpTitle");
    case "totp":
      return t("auth.twoFactorTitle");
    case "recovery":
      return t("auth.recoveryTitle");
    case "passkey":
      return t("auth.passkeyTitle");
    default:
      return t("auth.loginTitle", { name: props.appName });
  }
});

/** One-line hint under the heading. */
const viewHint = computed(() => {
  switch (view.value) {
    case "sign-up":
      return t("auth.signUpHint");
    case "totp":
      return t("auth.twoFactorHint");
    case "recovery":
      return t("auth.recoveryHint");
    case "passkey":
      return t("auth.passkeyHint");
    default:
      return t("auth.loginHint");
  }
});

/** The resume target, shown when the login page was reached by a redirect. */
const backto = ref("/");

let autoRedirectTimer: number | undefined;

onMounted(async () => {
  backto.value = backtoPath();

  // An error handed over by the external login callback lives in the url.
  const params = new URLSearchParams(location.search);
  const authError = params.get("auth_error") ?? params.get("error");
  if (authError) {
    error.value = decodeURIComponent(authError);
    dropQueryParam("auth_error");
    dropQueryParam("error");
  }

  try {
    await options.load();
  } catch (e) {
    error.value = messageOf(e) || t("auth.loginOptionsUnavailable");
    return;
  }

  // A `?token=` handed over by an external login: redeem it for a JWT.
  if (params.has("token")) {
    busy.value = true;
    try {
      await authState.redeemTokenIfPresent();
    } finally {
      busy.value = false;
    }
  }

  // `auto_redirect`: skip the form for the configured OIDC provider,
  // unless the user asked for it not to (`?disableAutoLogin=true`).
  const provider = loginOptions.value?.auto_redirect;
  const disabled = params.get("disableAutoLogin") === "true";
  if (provider && !disabled && !autoRedirected.value && !props.alreadyLoggedIn) {
    autoRedirected.value = true;
    notice.value = t("auth.errorAutoRedirect", {
      provider: providerLabel("Oidc", provider),
    });
    autoRedirectTimer = window.setTimeout(() => {
      authClient("").externalLogin(provider);
    }, 350);
  }
});

onBeforeUnmount(() => {
  if (autoRedirectTimer) window.clearTimeout(autoRedirectTimer);
});

// A view change clears a stale message so the next step starts clean.
watch(view, () => {
  error.value = "";
});
</script>

<template>
  <div class="login-shell">
    <!-- ── Brand / story panel ── -->
    <section class="login-story" :aria-label="appName">
      <div class="login-brand">
        <img class="login-brand-mark" src="/favicon.svg" alt="" />
        <span>{{ appName }}</span><small>CONSOLE</small>
      </div>

      <div class="story-content">
        <span class="eyebrow">{{ t("auth.storyEyebrow") }}</span>
        <h1 v-html="t('auth.headline')"></h1>

        <div class="network-art" aria-hidden="true">
          <svg viewBox="0 0 440 220" preserveAspectRatio="xMidYMid meet">
            <path
              d="M110 110H210Q240 110 240 55T290 35H350M210 110H350M210 110Q240 110 240 165T290 185H350"
            />
          </svg>

          <div class="network-center">
            <img class="login-glyph" src="/favicon.svg" alt="" />
            <span>{{ t("auth.nodeCore") }}</span>
          </div>

          <div class="network-node node-1">
            <svg
              class="login-glyph"
              viewBox="0 0 24 24"
              fill="currentColor"
              focusable="false"
            >
              <path
                d="M4 4h16v6H4V4Zm2 2v2h3V6H6Zm-2 8h16v6H4v-6Zm2 2v2h3v-2H6Z"
              />
            </svg>
            {{ t("auth.nodeServers") }}
          </div>

          <div class="network-node node-2">
            <svg
              class="login-glyph"
              viewBox="0 0 24 24"
              fill="currentColor"
              focusable="false"
            >
              <path
                d="M12 2 2 7l10 5 10-5-10-5Zm0 8.2L4.4 6.5 12 3.2l7.6 3.3L12 10.2ZM2 12l10 5 10-5-1.8-.9L12 15.2 3.8 11.1 2 12Zm0 5 10 5 10-5-1.8-.9L12 16.2 3.8 12.1 2 13Z"
              />
            </svg>
            {{ t("auth.nodeStacks") }}
          </div>

          <div class="network-node node-3">
            <svg
              class="login-glyph"
              viewBox="0 0 24 24"
              fill="currentColor"
              focusable="false"
            >
              <path
                d="m12 2 9 4v6c0 5-6 9-9 10-3-1-9-5-9-10V6l9-4Zm-1.3 13.7 6.6-6.6-1.4-1.4-5.2 5.2-2.6-2.6-1.4 1.4 4 4Z"
              />
            </svg>
            {{ t("auth.nodeSwarm") }}
          </div>
        </div>
      </div>
    </section>

    <!-- ── Form panel ── -->
    <main class="login-main">
      <div class="login-controls">
        <Segmented
          :model-value="locale"
          :options="localeItems"
          size="sm"
          :aria-label="t('nav.language')"
          @update:model-value="(value: string | number) => setLocale(String(value) as Locale)"
        />
        <IconButton
          :aria-label="themeTitle"
          :title="themeTitle"
          variant="ghost"
          @click="cycleTheme()"
        >
          <svg
            v-if="resolved === 'dark'"
            viewBox="0 0 24 24"
            fill="currentColor"
            width="16"
            height="16"
            aria-hidden="true"
          >
            <path
              d="M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9Zm0 2.1A7 7 0 0 0 18.9 16 7 7 0 0 1 12 5.1Z"
            />
          </svg>
          <svg
            v-else
            viewBox="0 0 24 24"
            width="16"
            height="16"
            aria-hidden="true"
          >
            <path
              d="M12 4V2m0 20v-2m8-8h2M2 12h2m13.7-5.7 1.4-1.4M4.9 19.1l1.4-1.4m11.4 0 1.4 1.4M4.9 4.9l1.4 1.4M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Z"
              stroke="currentColor"
              stroke-width="1.8"
              fill="none"
              stroke-linecap="round"
            />
          </svg>
        </IconButton>
      </div>

      <div class="login-form" :aria-busy="busy">
        <span class="login-lock" aria-hidden="true">
          <Lock :size="22" />
        </span>
        <span class="eyebrow">{{ t("auth.eyebrow") }}</span>
        <h2>{{ viewTitle }}</h2>
        <p class="login-hint">{{ viewHint }}</p>

        <p v-if="backto !== '/'" class="login-backto">
          {{ t("auth.rememberSession") }}
        </p>
        <p v-if="notice" class="alert info" role="status">{{ notice }}</p>
        <p v-if="error" class="alert danger" role="alert">{{ error }}</p>

        <Transition name="tab-fade" mode="out-in">
          <!-- Local login -->
          <div v-if="view === 'local'" key="local" class="login-fields">
            <form v-if="localEnabled" @submit.prevent="submitLocal">
              <div class="field">
                <label for="login-username">{{ t("auth.username") }}</label>
                <input
                  id="login-username"
                  v-model="username"
                  class="input"
                  type="text"
                  autocomplete="username"
                  autocapitalize="none"
                  spellcheck="false"
                  :placeholder="t('auth.usernamePlaceholder')"
                />
              </div>

              <div class="field">
                <label for="login-password">{{ t("auth.password") }}</label>
                <div class="login-password">
                  <input
                    id="login-password"
                    v-model="password"
                    class="input"
                    :type="showPassword ? 'text' : 'password'"
                    autocomplete="current-password"
                    :placeholder="t('auth.passwordPlaceholder')"
                  />
                  <Button
                    variant="ghost"
                    type="button"
                    :aria-label="
                      showPassword
                        ? t('auth.hidePassword')
                        : t('auth.showPassword')
                    "
                    :title="
                      showPassword ? t('auth.hidePassword') : t('auth.showPassword')
                    "
                    @click="showPassword = !showPassword"
                  >
                    <EyeOff v-if="showPassword" :size="16" />
                    <Eye v-else :size="16" />
                  </Button>
                </div>
              </div>

              <Button
                class="login-submit"
                variant="primary"
                size="lg"
                block
                type="submit"
                :icon="busy ? Loader2 : LogIn"
                :loading="busy"
                :disabled="busy || !username || !password"
              >
                {{ busy ? t("auth.loggingIn") : t("auth.login") }}
              </Button>
            </form>

            <div v-if="localEnabled && providers.length" class="login-divider">
              <span>{{ t("auth.or") }}</span>
            </div>

            <!-- External SSO providers (OIDC / GitHub / Google / stored) -->
            <div v-if="providers.length" class="login-sso-list">
              <Button
                v-for="provider in providers"
                :key="provider.id"
                class="login-sso"
                variant="secondary"
                size="lg"
                block
                :disabled="busy"
                @click="signInWith(provider)"
              >
                <component :is="providerIcon(provider.kind)" :size="16" />
                <span>{{
                  t("auth.continueWith", {
                    provider: providerLabel(provider.kind, provider.name),
                  })
                }}</span>
              </Button>
            </div>

            <Button
              v-if="localEnabled && providers.length"
              class="login-passkey"
              variant="ghost"
              block
              :icon="ScanLine"
              :disabled="busy"
              @click="startPasskeyLogin"
            >
              {{ t("auth.signInWithPasskey") }}
            </Button>

            <p v-if="localEnabled && !registrationDisabled" class="login-switch">
              <Button variant="link" type="button" @click="view = 'sign-up'">
                {{ t("auth.continueToSignUp") }}
              </Button>
            </p>

            <p v-if="!hasAnyLoginMethod" class="alert danger" role="alert">
              {{ t("auth.noLoginMethods") }}
            </p>
          </div>

          <!-- Sign Up -->
          <div v-else-if="view === 'sign-up'" key="sign-up" class="login-fields">
            <form @submit.prevent="submitSignUp">
              <div class="field">
                <label for="signup-username">{{ t("auth.username") }}</label>
                <input
                  id="signup-username"
                  v-model="signUpUsername"
                  class="input"
                  type="text"
                  autocomplete="username"
                  autocapitalize="none"
                  spellcheck="false"
                  :placeholder="t('auth.usernamePlaceholder')"
                />
              </div>

              <div class="field">
                <label for="signup-password">{{ t("auth.password") }}</label>
                <input
                  id="signup-password"
                  v-model="signUpPassword"
                  class="input"
                  type="password"
                  autocomplete="new-password"
                  :placeholder="t('auth.passwordPlaceholder')"
                />
              </div>

              <div class="field">
                <label for="signup-confirm">
                  {{ t("auth.confirmPassword") }}
                </label>
                <input
                  id="signup-confirm"
                  v-model="confirmPassword"
                  class="input"
                  type="password"
                  autocomplete="new-password"
                  :placeholder="t('auth.confirmPasswordPlaceholder')"
                />
              </div>

              <Button
                class="login-submit"
                variant="primary"
                size="lg"
                block
                type="submit"
                :icon="busy ? Loader2 : Check"
                :loading="busy"
                :disabled="busy || !signUpUsername || !signUpPassword"
              >
                {{ busy ? t("auth.signingUp") : t("auth.signUp") }}
              </Button>
            </form>

            <p class="login-switch">
              <Button variant="link" type="button" @click="view = 'local'">
                {{ t("auth.continueToLogin") }}
              </Button>
            </p>
          </div>

          <!-- TOTP 2FA -->
          <div v-else-if="view === 'totp'" key="totp" class="login-fields">
            <span class="login-second-factor" aria-hidden="true">
              <ShieldCheck :size="18" />
              {{ t("auth.totpPendingLabel") }}
            </span>
            <p class="login-hint">{{ t("auth.totpChallengeHint") }}</p>

            <form @submit.prevent="submitTotp">
              <div class="field">
                <label for="login-totp">{{ t("auth.totpCode") }}</label>
                <input
                  id="login-totp"
                  v-model="totpCode"
                  class="input code-input"
                  type="text"
                  inputmode="numeric"
                  autocomplete="one-time-code"
                  maxlength="6"
                  :placeholder="t('auth.totpPlaceholder')"
                />
              </div>

              <Button
                class="login-submit"
                variant="primary"
                size="lg"
                block
                type="submit"
                :loading="busy"
                :disabled="busy || totpCode.length < 6"
              >
                {{ busy ? t("auth.verifying") : t("auth.totpVerify") }}
              </Button>
            </form>

            <p class="login-switch">
              <Button variant="link" type="button" @click="view = 'recovery'">
                {{ t("auth.totpUseRecovery") }}
              </Button>
              <Button variant="link" type="button" @click="view = 'local'">
                {{ t("auth.back") }}
              </Button>
            </p>
          </div>

          <!-- Recovery code -->
          <div
            v-else-if="view === 'recovery'"
            key="recovery"
            class="login-fields"
          >
            <form @submit.prevent="submitRecovery">
              <div class="field">
                <label for="login-recovery">{{ t("auth.recoveryCode") }}</label>
                <input
                  id="login-recovery"
                  v-model="recoveryCode"
                  class="input"
                  type="text"
                  autocomplete="off"
                  autocapitalize="none"
                  spellcheck="false"
                  :placeholder="t('auth.recoveryPlaceholder')"
                />
              </div>

              <Button
                class="login-submit"
                variant="primary"
                size="lg"
                block
                type="submit"
                :loading="busy"
                :disabled="busy || !recoveryCode"
              >
                {{ busy ? t("auth.verifying") : t("auth.recoveryVerify") }}
              </Button>
            </form>

            <p class="login-switch">
              <Button variant="link" type="button" @click="view = 'totp'">
                {{ t("auth.totpBackToCode") }}
              </Button>
            </p>
          </div>

          <!-- Passkey -->
          <div v-else key="passkey" class="login-fields">
            <span class="login-second-factor" aria-hidden="true">
              <Fingerprint :size="18" />
              {{ t("auth.passkeyPendingLabel") }}
            </span>
            <p class="login-waiting">
              <Loader2 class="spin" :size="16" />
              {{ t("auth.passkeyPending") }}
            </p>
            <Button variant="ghost" block type="button" @click="view = 'local'">
              {{ t("auth.back") }}
            </Button>
          </div>
        </Transition>

        <p v-if="!hasAnyLoginMethod && view === 'local'" class="alert warn">
          <TriangleAlert :size="14" />
          {{ t("auth.localDisabled") }}
        </p>
      </div>
    </main>
  </div>
</template>

<style scoped>
.login-controls {
  position: absolute;
  top: 18px;
  right: 20px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.login-form {
  position: relative;
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.login-form h2 {
  margin: 0;
  font-size: 1.5rem;
}

.login-hint {
  margin: 0 0 4px;
  color: var(--muted);
  font-size: 0.9rem;
  line-height: 1.6;
}

.login-backto {
  margin: 0;
  font-size: 0.78rem;
  color: var(--faint);
}

.login-fields {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.login-fields form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.login-password {
  display: flex;
  align-items: center;
  gap: 6px;
}

.login-password .input {
  flex: 1;
}

.login-submit {
  margin-top: 4px;
}

.login-sso-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.login-sso {
  justify-content: flex-start;
  gap: 8px;
}

.login-second-factor {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  align-self: flex-start;
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--accent-weak);
  color: var(--accent-text);
  font-size: 0.75rem;
  font-weight: 600;
}

.login-waiting {
  display: flex;
  align-items: center;
  gap: 8px;
  color: var(--muted);
  font-size: 0.875rem;
}

.login-switch {
  display: flex;
  gap: 12px;
  margin: 0;
  justify-content: center;
}

.alert.warn {
  display: flex;
  align-items: center;
  gap: 6px;
}

.spin {
  animation: login-spin 1s linear infinite;
}

@keyframes login-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .spin {
    animation: none;
  }
}
</style>
