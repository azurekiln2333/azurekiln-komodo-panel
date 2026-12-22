<script setup lang="ts">
/**
 * The security and login sections of the profile page:
 *  - Change username / change password
 *  - TOTP 2FA enroll (QR + secret → confirm → RevealOnce recovery codes) / unenroll
 *  - Passkey enroll (`navigator.credentials.create`) / unenroll
 *  - `external_skip_2fa` toggle
 *  - Linked external logins (link / unlink), local login unlink
 *  - Log Out Everywhere (`EndUserSessions`)
 *
 * Every call is a *manage* request of the auth api, so Core may answer
 * `403 Reauthentication required`; the write hook intercepts that and
 * opens `ReauthModal`, and the user retries.
 */
import { computed, ref } from "vue";
import {
  Check,
  Fingerprint,
  KeyRound,
  Link2,
  LogOut,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Unlink,
} from "@/ui/ak-icons";
import {
  Button,
  ConfirmModal,
  CopyText,
  FormField,
  Panel,
  RevealOnce,
  Switch,
} from "@/ui";
import { useI18n } from "@/i18n";
import { useUser, useUserInvalidate, useWrite } from "@/lib/hooks";
import { type RequestError } from "@/lib/auth-state";
import { toast } from "@/lib/toast";
import {
  authClient,
  authManage,
  handleReauthenticationRequired,
  LOGIN_TOKENS,
  useAuthState,
  useLoginOptions,
} from "@/lib/auth-state";
import { toast as _toast } from "@/lib/toast";
import { Passkey } from "mogh_auth_client";
import { Types } from "@/api/komodo-client";

const { t } = useI18n();

interface ProviderOption {
  id: string;
  slug: string;
  name: string;
}
const user = useUser();
const userInvalidate = useUserInvalidate();
const options = useLoginOptions();
const authState = useAuthState();

const me = computed(() => user.data.value);

const props = defineProps<{
  /** The user whose security is shown (the signed-in user). */
  userId?: string;
}>();

// Props are accepted for parity with the service-user view; the sections
// always act on the signed-in user (`manage` requests have no target).
void props;
void authState;
void _toast;

// ── change username ────────────────────────────────────────────────

const newUsername = ref("");
const usernameBusy = ref(false);
const usernameError = ref("");
const usernameValid = computed(
  () => newUsername.value.length > 0 && newUsername.value !== me.value?.username,
);

async function changeUsername() {
  if (!usernameValid.value || usernameBusy.value) return;
  usernameBusy.value = true;
  usernameError.value = "";
  try {
    await authManage("UpdateUsername", { username: newUsername.value });
    newUsername.value = "";
    toast(t("profile.usernameUpdated"), "success");
    userInvalidate();
  } catch (e) {
    handleReauthenticationRequired(e);
    usernameError.value = messageOf(e);
  } finally {
    usernameBusy.value = false;
  }
}

// ── change password ────────────────────────────────────────────────

const newPassword = ref("");
const confirmPassword = ref("");
const passwordBusy = ref(false);
const passwordError = ref("");

const passwordValid = computed(
  () =>
    newPassword.value.length >= 8 &&
    newPassword.value === confirmPassword.value,
);

async function changePassword() {
  if (passwordBusy.value) return;
  passwordError.value = "";
  if (newPassword.value.length < 8) {
    passwordError.value = t("auth.passwordTooShort");
    return;
  }
  if (newPassword.value !== confirmPassword.value) {
    passwordError.value = t("auth.passwordsMismatch");
    return;
  }
  passwordBusy.value = true;
  try {
    await authManage("UpdatePassword", { password: newPassword.value });
    newPassword.value = "";
    confirmPassword.value = "";
    toast(t("profile.passwordUpdated"), "success");
    userInvalidate();
  } catch (e) {
    handleReauthenticationRequired(e);
    passwordError.value = messageOf(e);
  } finally {
    passwordBusy.value = false;
  }
}

// ── TOTP 2FA ───────────────────────────────────────────────────────

const totpEnrolled = computed(() => !!me.value?.totp?.confirmed_at);

const totpStep = ref<"idle" | "enroll" | "confirm" | "codes">("idle");
const totpUri = ref("");
const totpPng = ref("");
const totpCode = ref("");
const totpCodes = ref<string[]>([]);
const totpBusy = ref(false);
const totpError = ref("");

async function beginTotp() {
  totpBusy.value = true;
  totpError.value = "";
  try {
    const res = await authManage("BeginTotpEnrollment", {});
    totpUri.value = res.uri;
    totpPng.value = res.png;
    totpCode.value = "";
    totpStep.value = "enroll";
  } catch (e) {
    handleReauthenticationRequired(e);
    totpError.value = messageOf(e);
  } finally {
    totpBusy.value = false;
  }
}

async function confirmTotp() {
  if (totpBusy.value) return;
  totpError.value = "";
  if (!/^\d{6}$/.test(totpCode.value.trim())) {
    totpError.value = t("auth.totpCodeInvalid");
    return;
  }
  totpBusy.value = true;
  try {
    const res = await authManage("ConfirmTotpEnrollment", {
      code: totpCode.value.trim(),
    });
    totpCodes.value = res.recovery_codes;
    totpStep.value = "codes";
    toast(t("profile.totpEnrolledToast"), "success");
    userInvalidate();
  } catch (e) {
    handleReauthenticationRequired(e);
    totpError.value = messageOf(e);
  } finally {
    totpBusy.value = false;
  }
}

function finishTotp() {
  totpCodes.value = [];
  totpStep.value = "idle";
  totpUri.value = "";
  totpPng.value = "";
  totpCode.value = "";
}

const unenrollTotpOpen = ref(false);
const unenrollBusy = ref(false);

async function doUnenrollTotp() {
  unenrollBusy.value = true;
  try {
    await authManage("UnenrollTotp", {});
    toast(t("profile.totpUnenrolledToast"), "success");
    unenrollTotpOpen.value = false;
    userInvalidate();
  } catch (e) {
    handleReauthenticationRequired(e);
    toast(messageOf(e), "error");
  } finally {
    unenrollBusy.value = false;
  }
}

// ── Passkey ────────────────────────────────────────────────────────

const passkeyEnrolled = computed(() => !!me.value?.passkey?.created_at);
const passkeyBusy = ref(false);

async function enrollPasskey() {
  if (passkeyBusy.value) return;
  if (!window.PublicKeyCredential) {
    toast(t("auth.passkeyNotSupported"), "error");
    return;
  }
  passkeyBusy.value = true;
  try {
    const challenge = await authManage("BeginPasskeyEnrollment", {});
    const credential = await navigator.credentials.create(
      Passkey.prepareCreationChallengeResponse(challenge),
    );
    if (!credential) throw new Error("cancelled");
    await authManage("ConfirmPasskeyEnrollment", {
      credential: Passkey.credentialToJSON(credential),
    });
    toast(t("profile.passkeyEnrolledToast"), "success");
    userInvalidate();
  } catch (e) {
    handleReauthenticationRequired(e);
    const name = (e as { name?: string }).name;
    toast(
      name === "NotAllowedError"
        ? t("auth.passkeyCancelled")
        : messageOf(e) || t("auth.passkeyFailed"),
      "error",
    );
  } finally {
    passkeyBusy.value = false;
  }
}

const unenrollPasskeyOpen = ref(false);
const unenrollPasskeyBusy = ref(false);

async function doUnenrollPasskey() {
  unenrollPasskeyBusy.value = true;
  try {
    await authManage("UnenrollPasskey", {});
    toast(t("profile.passkeyUnenrolledToast"), "success");
    unenrollPasskeyOpen.value = false;
    userInvalidate();
  } catch (e) {
    handleReauthenticationRequired(e);
    toast(messageOf(e), "error");
  } finally {
    unenrollPasskeyBusy.value = false;
  }
}

// ── external_skip_2fa ──────────────────────────────────────────────

const skip2faBusy = ref(false);

async function toggleSkip2fa(value: boolean) {
  skip2faBusy.value = true;
  try {
    await authManage("UpdateExternalSkip2fa", { external_skip_2fa: value });
    toast(t("profile.externalSkip2faUpdated"), "success");
    userInvalidate();
  } catch (e) {
    handleReauthenticationRequired(e);
    toast(messageOf(e), "error");
  } finally {
    skip2faBusy.value = false;
  }
}

// ── linked logins ──────────────────────────────────────────────────

const linked = computed<Types.UserExternalLogin[]>(
  () => me.value?.external_logins ?? [],
);

const externalProviders = computed(
  () => (options.options.value as { providers?: ProviderOption[] } | undefined)?.providers ?? [],
);

/** Providers the user hasn't linked yet. */
const linkableProviders = computed(() =>
  externalProviders.value.filter(
    (provider) =>
      !linked.value.some((login) => login.provider_id === provider.id),
  ),
);

const linkingProvider = ref<string | null>(null);

async function linkProvider(slug: string) {
  if (linkingProvider.value) return;
  linkingProvider.value = slug;
  try {
    // `externalLink` begins the link on the session, then redirects.
    await authClient().externalLink(slug);
  } catch (e) {
    handleReauthenticationRequired(e);
    linkingProvider.value = null;
    toast(messageOf(e), "error");
  }
}

const unlinkTarget = ref<string | null>(null);
const unlinkBusy = ref(false);

async function doUnlink(providerId: string) {
  unlinkBusy.value = true;
  try {
    await authManage("UnlinkExternalLogin", { provider_id: providerId });
    toast(t("profile.unlinkedToast"), "success");
    unlinkTarget.value = null;
    userInvalidate();
  } catch (e) {
    handleReauthenticationRequired(e);
    toast(messageOf(e), "error");
  } finally {
    unlinkBusy.value = false;
  }
}

const unlinkLocalOpen = ref(false);
const unlinkLocalBusy = ref(false);

async function doUnlinkLocal() {
  unlinkLocalBusy.value = true;
  try {
    await authManage("UnlinkLocalLogin", {});
    toast(t("profile.unlinkLocalSuccess"), "success");
    unlinkLocalOpen.value = false;
    userInvalidate();
  } catch (e) {
    handleReauthenticationRequired(e);
    toast(messageOf(e), "error");
  } finally {
    unlinkLocalBusy.value = false;
  }
}

function providerName(providerId: string): string {
  const known = externalProviders.value.find((p) => p.id === providerId);
  return known?.name ?? providerId;
}

// ── log out everywhere ─────────────────────────────────────────────

const logoutEverywhereOpen = ref(false);
const logoutEverywhereBusy = ref(false);

const { mutateAsync: endSessions } = useWrite("EndUserSessions");

async function doLogoutEverywhere() {
  logoutEverywhereBusy.value = true;
  try {
    const user_id = me.value?._id?.$oid;
    await endSessions({ user: "" });
    if (user_id) LOGIN_TOKENS.remove(user_id);
    location.reload();
  } catch (e) {
    toast(messageOf(e), "error");
    logoutEverywhereBusy.value = false;
  }
}

function messageOf(e: unknown): string {
  const status = (e as Partial<RequestError> | undefined)?.status;
  if (status === 401) return t("auth.errorInvalidCredentials");
  if (status === 429) return t("auth.errorRateLimited");
  const detail = (e as Partial<RequestError> | undefined)?.result?.error;
  return detail || t("auth.reauthRequired");
}

void authState;
void _toast;
</script>

<template>
  <div class="auth-security">
    <!-- Username -->
    <Panel :title="t('profile.changeUsername')">
          <template #icon><KeyRound :size="16" aria-hidden="true" /></template>
      <form class="security-form" @submit.prevent="changeUsername">
        <FormField v-slot="{ id }" :label="t('profile.newUsername')">
          <input
            :id="id"
            v-model="newUsername"
            class="ak-input"
            type="text"
            autocomplete="username"
            :placeholder="me?.username ?? ''"
            :disabled="usernameBusy"
          />
        </FormField>
        <p v-if="usernameError" class="ak-alert is-danger" role="alert">
          {{ usernameError }}
        </p>
        <Button
          variant="primary"
          type="submit"
          :loading="usernameBusy"
          :disabled="!usernameValid || usernameBusy"
        >
            <template #icon-left><Check :size="16" aria-hidden="true" /></template>
          {{ t("profile.changeUsernameButton") }}
        </Button>
      </form>
    </Panel>

    <!-- Password -->
    <Panel :title="t('profile.changePassword')">
          <template #icon><KeyRound :size="16" aria-hidden="true" /></template>
      <form class="security-form" @submit.prevent="changePassword">
        <FormField v-slot="{ id }" :label="t('profile.newPassword')">
          <input
            :id="id"
            v-model="newPassword"
            class="ak-input"
            type="password"
            autocomplete="new-password"
            :disabled="passwordBusy"
          />
        </FormField>
        <FormField v-slot="{ id }" :label="t('profile.confirmNewPassword')">
          <input
            :id="id"
            v-model="confirmPassword"
            class="ak-input"
            type="password"
            autocomplete="new-password"
            :disabled="passwordBusy"
          />
        </FormField>
        <p class="local-hint">{{ t("profile.passwordHint") }}</p>
        <p v-if="passwordError" class="ak-alert is-danger" role="alert">
          {{ passwordError }}
        </p>
        <Button
          variant="primary"
          type="submit"
          :loading="passwordBusy"
          :disabled="!passwordValid || passwordBusy"
        >
            <template #icon-left><Check :size="16" aria-hidden="true" /></template>
          {{ t("profile.changePasswordButton") }}
        </Button>
      </form>
    </Panel>

    <!-- TOTP 2FA -->
    <Panel :title="t('profile.totp')">
          <template #icon><ShieldCheck :size="16" aria-hidden="true" /></template>
      <div class="security-row">
        <span
          class="status-pill"
          :class="totpEnrolled ? 'status-pill--ok' : 'status-pill--off'"
        >
          {{
            totpEnrolled
              ? t("profile.totpEnrolled")
              : t("profile.totpNotEnrolled")
          }}
        </span>
        <Button
          v-if="totpEnrolled"
          variant="danger"
          :disabled="unenrollBusy"
          @click="unenrollTotpOpen = true"
        >
            <template #icon-left><ShieldAlert :size="16" aria-hidden="true" /></template>
          {{ t("profile.totpUnenroll") }}
        </Button>
        <Button
          v-else
          variant="primary"
          :loading="totpBusy"
          :disabled="totpBusy || totpStep !== 'idle'"
          @click="beginTotp"
        >
            <template #icon-left><QrCode :size="16" aria-hidden="true" /></template>
          {{ t("profile.totpEnroll") }}
        </Button>
      </div>

      <p v-if="totpError" class="ak-alert is-danger" role="alert">{{ totpError }}</p>

      <!-- Enroll: QR + secret -->
      <div v-if="totpStep === 'enroll'" class="totp-enroll">
        <p class="local-hint">{{ t("profile.totpEnrollHint") }}</p>
        <img
          v-if="totpPng"
          class="totp-qr"
          :src="`data:image/png;base64,${totpPng}`"
          :alt="t('profile.totpScanQr')"
        />
        <div class="totp-secret">
          <span class="local-hint">{{ t("profile.totpUri") }}</span>
          <CopyText :value="totpUri" :label="t('profile.totpUri')" mono />
        </div>

        <form class="security-form" @submit.prevent="confirmTotp">
          <FormField v-slot="{ id }" :label="t('auth.totpCode')">
            <input
              :id="id"
              v-model="totpCode"
              class="ak-input ak-code-input"
              type="text"
              inputmode="numeric"
              autocomplete="one-time-code"
              maxlength="6"
              :placeholder="t('auth.totpPlaceholder')"
            />
          </FormField>
          <Button
            variant="primary"
            type="submit"
            :loading="totpBusy"
            :disabled="totpBusy || totpCode.length < 6"
          >
            <template #icon-left><Check :size="16" aria-hidden="true" /></template>
            {{ t("profile.totpConfirm") }}
          </Button>
        </form>
        <p class="local-hint">{{ t("profile.totpConfirmHint") }}</p>
      </div>

      <!-- Recovery codes, shown once -->
      <div v-if="totpStep === 'codes'" class="totp-codes">
        <p class="local-hint">{{ t("profile.totpRecoveryCodesHint") }}</p>
        <FormField
          v-for="(code, i) in totpCodes"
          :key="i"
          :label="t('profile.totpRecoveryCodes') + ' ' + (i + 1)"
        >
          <RevealOnce :value="code" />
        </FormField>
        <Button primary @click="finishTotp">{{ t("profile.totpConfirmSaved") }}</Button>
      </div>
    </Panel>

    <!-- Passkey -->
    <Panel :title="t('profile.passkey')">
          <template #icon><Fingerprint :size="16" aria-hidden="true" /></template>
      <div class="security-row">
        <span
          class="status-pill"
          :class="passkeyEnrolled ? 'status-pill--ok' : 'status-pill--off'"
        >
          {{
            passkeyEnrolled
              ? t("profile.passkeyEnrolled")
              : t("profile.passkeyNotEnrolled")
          }}
        </span>
        <Button
          v-if="passkeyEnrolled"
          variant="danger"
          :disabled="unenrollPasskeyBusy"
          @click="unenrollPasskeyOpen = true"
        >
            <template #icon-left><Unlink :size="16" aria-hidden="true" /></template>
          {{ t("profile.passkeyUnenroll") }}
        </Button>
        <Button
          v-else
          variant="primary"
          :loading="passkeyBusy"
          :disabled="passkeyBusy"
          @click="enrollPasskey"
        >
            <template #icon-left><Fingerprint :size="16" aria-hidden="true" /></template>
          {{ t("profile.passkeyEnroll") }}
        </Button>
      </div>
      <p class="local-hint">{{ t("profile.passkeyEnrollHint") }}</p>
    </Panel>

    <!-- external_skip_2fa -->
    <Panel :title="t('profile.externalSkip2fa')">
          <template #icon><Link2 :size="16" aria-hidden="true" /></template>
      <div class="security-row">
        <Switch
          :model-value="!!me?.external_skip_2fa"
          :disabled="skip2faBusy"
          :aria-label="t('profile.externalSkip2fa')"
          @update:model-value="toggleSkip2fa"
        />
      </div>
      <p class="local-hint">{{ t("profile.externalSkip2faHint") }}</p>
    </Panel>

    <!-- Linked logins -->
    <Panel :title="t('profile.linkedLogins')">
          <template #icon><Link2 :size="16" aria-hidden="true" /></template>
      <ul v-if="linked.length" class="linked-list">
        <li v-for="login in linked" :key="login.provider_id" class="linked-row">
          <span class="linked-name">{{ providerName(login.provider_id) }}</span>
          <span v-if="login.linked_at" class="local-hint">
            {{ t("profile.linkedAt") }}:
            {{ new Date(login.linked_at).toLocaleDateString() }}
          </span>
          <Button
            variant="ghost"
            size="sm"
            @click="unlinkTarget = login.provider_id"
          >
            <template #icon-left><Unlink :size="16" aria-hidden="true" /></template>
            {{ t("profile.unlinkProvider", { provider: providerName(login.provider_id) }) }}
          </Button>
        </li>
      </ul>
      <p v-else class="local-hint">{{ t("profile.linkedLoginsEmpty") }}</p>

      <div v-if="linkableProviders.length" class="link-providers">
        <Button
          v-for="provider in linkableProviders"
          :key="provider.id"
          variant="secondary"
          :loading="linkingProvider === provider.slug"
          :disabled="!!linkingProvider"
          @click="linkProvider(provider.slug)"
        >
            <template #icon-left><Link2 :size="16" aria-hidden="true" /></template>
          {{ t("profile.linkProvider", { provider: provider.name }) }}
        </Button>
      </div>
    </Panel>

    <!-- Log out everywhere -->
    <Panel :title="t('profile.logoutEverywhere')">
          <template #icon><LogOut :size="16" aria-hidden="true" /></template>
      <Button
        variant="danger"
        :loading="logoutEverywhereBusy"
        @click="logoutEverywhereOpen = true"
      >
            <template #icon-left><LogOut :size="16" aria-hidden="true" /></template>
        {{ t("profile.logoutEverywhere") }}
      </Button>
      <p class="local-hint">{{ t("profile.logoutEverywhereHint") }}</p>
    </Panel>

    <!-- Confirms -->
    <ConfirmModal
      :open="unenrollTotpOpen"
      :title="t('profile.totpUnenroll')"
      :message="t('profile.totpUnenrollConfirm')"
      danger
      :loading="unenrollBusy"
      :confirm-label="t('profile.totpUnenroll')"
      :cancel-label="t('common.cancel')"
      @confirm="doUnenrollTotp"
      @close="unenrollTotpOpen = false"
    />

    <ConfirmModal
      :open="unenrollPasskeyOpen"
      :title="t('profile.passkeyUnenroll')"
      :message="t('profile.passkeyUnenrollConfirm')"
      danger
      :loading="unenrollPasskeyBusy"
      :confirm-label="t('profile.passkeyUnenroll')"
      :cancel-label="t('common.cancel')"
      @confirm="doUnenrollPasskey"
      @close="unenrollPasskeyOpen = false"
    />

    <ConfirmModal
      :open="!!unlinkTarget"
      :title="t('profile.unlinkProvider', { provider: providerName(unlinkTarget ?? '') })"
      :message="
        t('profile.unlinkProviderConfirm', {
          provider: providerName(unlinkTarget ?? ''),
        })
      "
      danger
      :loading="unlinkBusy"
      :confirm-label="t('common.confirm')"
      :cancel-label="t('common.cancel')"
      @confirm="unlinkTarget && doUnlink(unlinkTarget)"
      @close="unlinkTarget = null"
    />

    <ConfirmModal
      :open="unlinkLocalOpen"
      :title="t('profile.unlinkLocal')"
      :message="t('profile.unlinkLocalConfirm')"
      danger
      :loading="unlinkLocalBusy"
      :confirm-label="t('profile.unlinkLocal')"
      :cancel-label="t('common.cancel')"
      @confirm="doUnlinkLocal"
      @close="unlinkLocalOpen = false"
    />

    <ConfirmModal
      :open="logoutEverywhereOpen"
      :title="t('profile.logoutEverywhere')"
      :message="t('profile.logoutEverywhereConfirm')"
      danger
      :loading="logoutEverywhereBusy"
      :confirm-label="t('profile.logoutEverywhere')"
      :cancel-label="t('common.cancel')"
      @confirm="doLogoutEverywhere"
      @close="logoutEverywhereOpen = false"
    />
  </div>
</template>

<style scoped>
.auth-security {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.security-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-width: 440px;
}

.security-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.status-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
}

.status-pill--ok {
  background: var(--ak-success-soft);
  color: var(--ak-success);
}

.status-pill--off {
  background: var(--ak-surface-3);
  color: var(--ak-muted);
}

/* renamed off the global .field-hint so it never fights .ak-hint */
.local-hint {
  margin: 0;
  color: var(--ak-faint);
  font-size: 0.78rem;
  line-height: 1.55;
}

.totp-enroll {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--ak-border);
}

.totp-qr {
  width: 180px;
  height: 180px;
  border-radius: var(--ak-radius-sm);
  border: 1px solid var(--ak-border);
  /* fixed light plate: a QR code must stay scannable in dark mode */
  background: var(--ak-primary-fixed);
  padding: 8px;
}

.totp-secret {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.totp-codes {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--ak-border);
}

.linked-list {
  list-style: none;
  margin: 0 0 12px;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.linked-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: 10px;
}

.linked-name {
  font-weight: 600;
  font-size: 0.875rem;
}

.link-providers {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 8px;
}
</style>
