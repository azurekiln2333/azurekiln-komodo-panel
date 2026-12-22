<script setup lang="ts">
/**
 * Shown when Core answers `GetUser` with a user whose `enabled` is
 * `false`: its token stays valid, so the other requests are refused
 * instead of the token being latched. The way out is to log out this
 * account (dropping its token and its local drafts).
 */
import { computed } from "vue";
import { LogOut, UserX } from "@/ui/ak-icons";
import { Button } from "@/ui";
import { useI18n } from "@/i18n";
import { useUser } from "@/lib/hooks";
import { LOGIN_TOKENS, extractUserId } from "@/lib/auth-state";

const { t } = useI18n();
const user = useUser();

const username = computed(() => user.data.value?.username ?? "");

function logout() {
  const user_id = extractUserId(LOGIN_TOKENS.jwt());
  if (user_id) LOGIN_TOKENS.remove(user_id);
  location.reload();
}
</script>

<template>
  <div class="ak-gate" role="alert">
    <div class="ak-gate-card disabled-card">
      <span class="disabled-emblem" aria-hidden="true"><UserX :size="30" /></span>
      <span class="ak-small ak-muted">{{ t("auth.eyebrow") }}</span>
      <h1 class="disabled-title">{{ t("auth.userDisabledTitle") }}</h1>
      <p class="disabled-hint ak-muted">{{ t("auth.userDisabledHint") }}</p>
      <p v-if="username" class="disabled-user ak-mono ak-small">{{ username }}</p>
      <Button variant="danger" :icon="LogOut" @click="logout">
        {{ t("auth.userDisabledLogout") }}
      </Button>
    </div>
  </div>
</template>

<style scoped>
.disabled-card {
  align-items: center;
  text-align: center;
  gap: 12px;
  padding-top: 34px;
}

.disabled-emblem {
  width: 60px;
  height: 60px;
  border-radius: var(--ak-radius-lg);
  display: grid;
  place-items: center;
  background: var(--ak-danger-soft);
  color: var(--ak-danger);
}

.disabled-title {
  margin: 0;
  font-size: 1.4rem;
  overflow-wrap: anywhere;
}

.disabled-hint {
  margin: 0;
  font-size: var(--ak-fs-sm);
  line-height: 1.6;
}

.disabled-user {
  margin: 0;
}
</style>
