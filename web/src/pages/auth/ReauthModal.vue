<script setup lang="ts">
/**
 * Inline re-authentication dialog.
 *
 * Every auth-api *manage* request which changes how a user logs in
 * (password, 2FA, linked logins, api / signing keys) is only accepted
 * with a token issued a short while ago. Core then answers `403` with
 * `Reauthentication required`; the write hooks hand that to
 * `handleReauthenticationRequired`, which opens this dialog, and the
 * caller retries once the user proved it is them again.
 *
 * Re-authenticating means trading the password for a fresh login token
 * (`LoginLocalUser`) and storing it, which also refreshes the session's
 * "recent login" window. A user who only has an external login (no
 * local password) is sent back through the full login page instead: the
 * provider is the only way to prove who they are.
 */
import { computed, nextTick, ref, watch } from "vue";
import { KeyRound, ShieldCheck } from "@/ui/ak-icons";
import { Button, FormField, Modal } from "@/ui";
import { useI18n } from "@/i18n";
import {
  LOGIN_TOKENS,
  authLogin,
  backtoPath,
  useReauthModal,
} from "@/lib/auth-state";
import { useUser, useUserInvalidate } from "@/lib/hooks";

const { t } = useI18n();
const reauth = useReauthModal();
const userInvalidate = useUserInvalidate();
const user = useUser();

const password = ref("");
const error = ref("");
const busy = ref(false);
const input = ref<HTMLInputElement | null>(null);

const open = computed(() => reauth.open.value);
const canSubmit = computed(() => password.value.length > 0 && !busy.value);
const username = computed(() => user.data.value?.username ?? "");

/** Users without a local password re-login through the login page. */
const canPrompt = computed(() => true);

watch(open, async (isOpen) => {
  if (!isOpen) return;
  password.value = "";
  error.value = "";
  await nextTick();
  input.value?.focus();
});

function messageOf(e: unknown): string {
  const status = (e as { status?: number }).status;
  if (status === 401) return t("auth.errorInvalidCredentials");
  if (status === 429) return t("auth.errorRateLimited");
  const detail = (e as { result?: { error?: string } }).result?.error;
  return detail || t("auth.reauthenticateFailed");
}

async function submit() {
  if (!canSubmit.value) return;
  busy.value = true;
  error.value = "";
  try {
    const response = await authLogin("LoginLocalUser", {
      username: username.value,
      password: password.value,
    });
    if (response.type === "Jwt") {
      LOGIN_TOKENS.add_and_change(response.data.jwt);
      userInvalidate();
      password.value = "";
      // The retried write succeeded; `resolve(true)` lets the write hook retry.
      reauth.resolve(true);
      return;
    }
    // A second factor is due again: the full login page can ask for it.
    sendToLogin();
  } catch (e) {
    error.value = messageOf(e);
  } finally {
    busy.value = false;
  }
}

/** Leave the dialog and log in again from the login page. */
function sendToLogin() {
  reauth.resolve(false);
  const backto = encodeURIComponent(backtoPath());
  location.assign(`/login?backto=${backto}`);
}

function cancel() {
  error.value = "";
  password.value = "";
  reauth.cancel();
}
</script>

<template>
  <Modal
    :open="open"
    :title="t('auth.reauthenticateTitle')"
    narrow
    @close="cancel"
  >
    <div class="reauth">
      <span class="reauth-emblem" aria-hidden="true">
        <ShieldCheck :size="26" />
      </span>
      <p class="reauth-hint ak-muted">{{ t("auth.reauthenticateHint") }}</p>

      <form class="reauth-form ak-stack" @submit.prevent="submit">
        <FormField v-slot="{ id }" :label="t('auth.password')" required>
          <input
            :id="id"
            ref="input"
            v-model="password"
            class="ak-input"
            type="password"
            autocomplete="current-password"
            :placeholder="t('auth.reauthenticatePasswordPlaceholder')"
            :aria-invalid="!!error"
            :aria-busy="busy"
          />
        </FormField>

        <p v-if="error" class="ak-alert is-danger" role="alert">{{ error }}</p>

        <div class="reauth-actions">
          <Button variant="ghost" type="button" @click="cancel">
            {{ t("auth.reauthenticateCancel") }}
          </Button>
          <Button
            v-if="canPrompt"
            variant="primary"
            type="submit"
            :icon="KeyRound"
            :loading="busy"
            :disabled="!canSubmit"
          >
            {{ t("auth.reauthenticateSubmit") }}
          </Button>
          <Button v-else variant="primary" type="button" @click="sendToLogin">
            {{ t("auth.backToLogin") }}
          </Button>
        </div>
      </form>
    </div>
  </Modal>
</template>

<style scoped>
.reauth {
  display: flex;
  flex-direction: column;
  gap: 14px;
  align-items: center;
  text-align: center;
}

.reauth-emblem {
  width: 52px;
  height: 52px;
  border-radius: var(--ak-radius-lg);
  display: grid;
  place-items: center;
  background: var(--ak-primary-fixed);
  color: var(--ak-primary-text);
}

.reauth-hint {
  margin: 0;
  font-size: var(--ak-fs-sm);
  line-height: 1.6;
}

.reauth-form {
  width: 100%;
  text-align: left;
}

.reauth-actions {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}

.reauth-hint {
  overflow-wrap: anywhere;
}
</style>
