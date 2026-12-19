<script setup lang="ts">
/**
 * Shown when Core answers `GetUser` with a user whose `enabled` is
 * `false`: its token stays valid, so the other requests are refused
 * instead of the token being latched. The way out is to log out this
 * account (dropping its token and its local drafts).
 */
import { computed } from "vue";
import { LogOut, UserX } from "lucide-vue-next";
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
  <div class="disabled-screen" role="alert">
    <div class="disabled-card">
      <span class="disabled-emblem" aria-hidden="true"><UserX :size="30" /></span>
      <span class="eyebrow">{{ t("auth.eyebrow") }}</span>
      <h1>{{ t("auth.userDisabledTitle") }}</h1>
      <p class="disabled-hint">{{ t("auth.userDisabledHint") }}</p>
      <p v-if="username" class="disabled-user">{{ username }}</p>
      <Button variant="danger" :icon="LogOut" @click="logout">
        {{ t("auth.userDisabledLogout") }}
      </Button>
    </div>
  </div>
</template>

<style scoped>
.disabled-screen {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  background: var(--bg);
  padding: 24px;
}

.disabled-card {
  width: min(420px, 100%);
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg, 16px);
  padding: 34px 28px 28px;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 12px;
}

.disabled-emblem {
  width: 60px;
  height: 60px;
  border-radius: 16px;
  display: grid;
  place-items: center;
  background: var(--danger-weak);
  color: var(--danger);
}

h1 {
  margin: 0;
  font-size: 1.4rem;
}

.disabled-hint {
  margin: 0;
  color: var(--muted);
  font-size: 0.9rem;
  line-height: 1.6;
}

.disabled-user {
  margin: 0;
  font-family: monospace;
  font-size: 0.85rem;
  color: var(--text-2);
}
</style>
