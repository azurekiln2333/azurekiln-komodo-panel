/**
 * The app root: a state machine, not a layout.
 *
 * It exists to guarantee a flash free first paint (matching
 * `azurekiln-gateway-checkin` `b26b397`): while the `ExchangeForJwt`
 * redemption or the first `GetUser` is in flight the user sees `BootScreen`,
 * never the login form nor a half authenticated shell.
 *
 * Decision order (first match wins), mirroring `komodo-main/ui/src/router.tsx`:
 *   1. `BootScreen`           — `ExchangeForJwt` not redeemed yet, or a usable token
 *                               exists but `GetUser` has not answered yet
 *   2. `LoginPage`            — a second factor (passkey / TOTP) is pending, or
 *                               signed out while on `/login`
 *   3. `WaitingForCore`       — Core unreachable and retrying (never a logout)
 *   4. `UserDisabledPage`     — Core answered 403 `User is not enabled`
 *   5. `RouterView` + overlays — authenticated console
 *
 * Signed out on a console route: the router is sent to `/login?backto=…`
 * while `BootScreen` keeps rendering, so the login form never flashes on the
 * wrong url.
 *
 * `App.vue` reads `useAuthState()` directly: the module exports the reactive
 * flags (`jwtRedeemReady`, `passkeyPending`, `totpPending`), not refs nested
 * under a `state` wrapper.
 */

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { RouterView, useRoute, useRouter } from "vue-router";

import BootScreen from "@/pages/auth/BootScreen.vue";
import LoginPage from "@/pages/auth/LoginPage.vue";
import ReauthModal from "@/pages/auth/ReauthModal.vue";
import UserDisabledPage from "@/pages/auth/UserDisabledPage.vue";
import WaitingForCore from "@/pages/auth/WaitingForCore.vue";
import ToastStack from "@/ui/ToastStack.vue";

import { backtoPath, useAuthState } from "@/lib/auth-state.ts";
import { useI18n } from "@/i18n";
import {
  isRefusedToken,
  sendableJwt,
  setupResetOnUserChange,
  useBootResolved,
  useJwt,
  useUser,
} from "@/lib/hooks.ts";
import { useWebsocket } from "@/lib/socket.ts";
import { useTheme } from "@/lib/theme.ts";

const route = useRoute();
const router = useRouter();
const { t } = useI18n();

// ---- root side effects: theme, cache reset, WebSocket manager ---------------
useTheme();
setupResetOnUserChange();

const { startSocketManager } = useWebsocket();
startSocketManager();

// ---- auth state -------------------------------------------------------------
const { jwtRedeemReady, passkeyPending, totpPending, redeemTokenIfPresent } =
  useAuthState();

// Initial navigation can restore the original URL after a fast exchange.
// Update the route as well as history before using it as a return path.
const routerNavigable = ref(false);
async function prepareRoute() {
  try {
    await Promise.all([router.isReady(), redeemTokenIfPresent()]);
    const { redeem_ready: _redeemReady, totp: _totp, passkey: _passkey, ...query } = route.query;
    if (
      "redeem_ready" in route.query ||
      "totp" in route.query ||
      "passkey" in route.query
    ) {
      await router.replace({ path: route.path, query, hash: route.hash });
    }
  } catch (error) {
    console.error("[boot] initial navigation failed", error);
  } finally {
    routerNavigable.value = true;
  }
}
void prepareRoute();

/** A second factor (passkey / TOTP) is pending: `LoginPage` handles it. */
const secondFactorPending = computed(
  () => passkeyPending.value || totpPending.value,
);

// ---- the root user query ----------------------------------------------------
const { data: user, error, failureCount, failureReason } = useUser();
const bootResolved = useBootResolved();
const jwt = useJwt();

const isLoginRoute = computed(() => route.name === "login");

/** A usable token exists but its `GetUser` answer has not arrived yet. */
const awaitingFirstAnswer = computed(() => {
  if (secondFactorPending.value) return false;
  if (!sendableJwt(jwt.value)) return false;
  return !bootResolved.value;
});

const tokenRefused = computed(() => isRefusedToken(error.value));

/** Signed out: no sendable token, or Core refused the one we had. */
const signedOut = computed(() => !sendableJwt(jwt.value) || tokenRefused.value);

// Redirects wait for authentication, never for their own loading screen.
const authSettling = computed(
  () =>
    !jwtRedeemReady.value ||
    awaitingFirstAnswer.value ||
    secondFactorPending.value,
);

const awaitingLoginRedirect = computed(
  () => !secondFactorPending.value && signedOut.value && !isLoginRoute.value,
);

const showBoot = computed(
  () =>
    !routerNavigable.value ||
    !jwtRedeemReady.value ||
    awaitingFirstAnswer.value ||
    awaitingLoginRedirect.value ||
    (isLoginRoute.value && !signedOut.value && !authSettling.value),
);

const showLogin = computed(() => {
  if (showBoot.value) return false;
  if (secondFactorPending.value) return true;
  return signedOut.value && isLoginRoute.value;
});

/** Core not answering and retrying: wait, never bounce to the login page. */
const coreUnreachable = computed(() => {
  if (showBoot.value || showLogin.value || signedOut.value) return false;
  const failure = failureReason.value ?? error.value;
  if (!user.value) return true;
  return Boolean(failure) && failureCount.value >= 2;
});

/** The longest slice of Core's error shown while waiting. */
const MAX_FAILURE_LENGTH = 200;

const failureMessage = computed(() => {
  const failure = failureReason.value ?? error.value;
  if (!failure) return undefined;
  const status = (failure as { status?: number }).status;
  if (status === 1) return t("app.coreUnreachable");
  const message = (failure as { result?: { error?: unknown } }).result?.error;
  if (typeof message === "string" && message) {
    return message.length > MAX_FAILURE_LENGTH
      ? `${message.slice(0, MAX_FAILURE_LENGTH)}...`
      : message;
  }
  return t("app.coreNoAnswer");
});

const showWaiting = computed(
  () => !showBoot.value && !showLogin.value && coreUnreachable.value,
);

const showDisabled = computed(
  () =>
    !showBoot.value &&
    !showLogin.value &&
    !showWaiting.value &&
    Boolean(user.value) &&
    user.value?.enabled === false,
);

const showConsole = computed(
  () =>
    !showBoot.value &&
    !showLogin.value &&
    !showWaiting.value &&
    !showDisabled.value &&
    // Never mount the console for a signed out session: the router may
    // still be on a console route for a tick before it reaches `/login`.
    !signedOut.value &&
    Boolean(user.value),
);

/** Navigate to the login page after a sign out, remembering the target. */
watch(
  [routerNavigable, authSettling, signedOut, isLoginRoute, () => route.fullPath],
  ([navigable, settling, out, onLoginRoute]) => {
    if (!navigable || settling) return;
    if (!out || onLoginRoute) return;
    const backto = route.fullPath;
    void router.replace(
      backto === "/" || backto === "" ? "/login" : `/login?backto=${encodeURIComponent(backto)}`,
    );
  },
  { immediate: true },
);

/** Signed in while on the login page: go to the requested page. */
watch(
  [routerNavigable, authSettling, signedOut, isLoginRoute, () => route.fullPath],
  ([navigable, settling, out, onLoginRoute]) => {
    if (!navigable || settling || out || !onLoginRoute) return;
    const backto = backtoPath();
    void router.replace(router.resolve(backto).name === "login" ? "/" : backto);
  },
  { immediate: true },
);

/** Called by `LoginPage` after a successful login. */
const onLogin = () => {
  void router.replace(route.path === "/login" ? "/" : route.path);
};
</script>

<template>
  <BootScreen v-if="showBoot" />
  <LoginPage v-else-if="showLogin" :already-logged-in="!signedOut" :on-login="onLogin" />
  <WaitingForCore
    v-else-if="showWaiting"
    :failures="failureCount"
    :error="failureMessage"
    :retrying="failureCount > 0"
  />
  <UserDisabledPage v-else-if="showDisabled" />
  <template v-else-if="showConsole">
    <!--
      `OmniSearch` and `KeyboardShortcuts` are mounted once, by `AppShell`:
      both register their own document-level key handlers, so a second copy
      here would double-bind `Shift+S` / `?`.
    -->
    <RouterView />
    <ReauthModal />
    <ToastStack />
  </template>
</template>
