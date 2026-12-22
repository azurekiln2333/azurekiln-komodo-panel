<script setup lang="ts">
/**
 * Profile page: the signed-in user's own credentials and security.
 *
 * - Account header (username, admin/super-admin badges)
 * - `AuthSecuritySections`: username, password, TOTP 2FA, passkey,
 *   `external_skip_2fa`, linked logins, log out everywhere
 * - Workload identity users have no login of their own: only the note
 * - `SigningKeysSection` + `ApiKeysSection`
 * - `LoginRecordsTable` filtered to this user
 *
 * Layout follows `komodo-main/ui/src/pages/profile.tsx`: the header on
 * top, the sections stacked below, everything inside `EntityPage`.
 */
import { computed, ref } from "vue";
import { Key, LogOut, ShieldCheck } from "@/ui/ak-icons";
import {
  ConfirmModal,
  EmptyState,
  EntityPage,
  PageGuard,
  PageFrame,
} from "@/ui";
import { useI18n } from "@/i18n";
import { useUser, useUserInvalidate, useWrite, useSetTitle } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { LOGIN_TOKENS } from "@/lib/auth-state";
import AuthSecuritySections from "./AuthSecuritySections.vue";
import ApiKeysSection from "@/components/credentials/ApiKeysSection.vue";
import SigningKeysSection from "@/components/credentials/SigningKeysSection.vue";
import LoginRecordsTable from "@/components/common/LoginRecordsTable.vue";

const { t } = useI18n();
const user = useUser();
const userInvalidate = useUserInvalidate();

useSetTitle(computed(() => t("profile.title")));

const me = computed(() => user.data.value);
const userId = computed(() => me.value?._id?.$oid);
const isWorkload = computed(() => me.value?.config?.type === "Workload");

/** Whether this user has a password set locally, to offer unlinking it. */
const passwordSet = computed(() => {
  // `userPasswordSet` checks the local login in `linked_logins` or the
  // account's primary login; the profile API exposes `linked_logins`.
  const logins = (me.value as { linked_logins?: unknown[] } | undefined)
    ?.linked_logins;
  return Array.isArray(logins) && logins.length > 0;
});

const endSessionsOpen = ref(false);
const endingSessions = ref(false);
const { mutateAsync: endSessions } = useWrite("EndUserSessions");

async function confirmEndSessions() {
  endingSessions.value = true;
  try {
    await endSessions({ user: "" });
    if (userId.value) LOGIN_TOKENS.remove(userId.value);
    location.reload();
  } catch (e) {
    toast(
      (e as { result?: { error?: string } })?.result?.error ??
        t("errors.failedToSave"),
      "error",
    );
    endingSessions.value = false;
    endSessionsOpen.value = false;
  }
}

void userInvalidate;
void passwordSet;
void ShieldCheck;
void Key;
void LogOut;
</script>

<template>
  <PageFrame>
    <PageGuard
      :is-pending="user.isPending.value"
      :error="!me ? t('errors.notFound') : undefined"
    >
      <EntityPage v-if="me">
        <header class="profile-header">
          <div class="profile-identity">
            <span class="profile-avatar" aria-hidden="true">
              {{ (me.username ?? "?").slice(0, 1).toUpperCase() }}
            </span>
            <div>
              <h1 class="profile-name">{{ me.username }}</h1>
              <div class="profile-badges">
                <span v-if="me.enabled === false" class="badge badge--danger">
                  {{ t("common.disabled") }}
                </span>
                <span v-if="me.super_admin" class="badge badge--accent">
                  {{ t("users.superAdmin") }}
                </span>
                <span v-else-if="me.admin" class="badge badge--accent">
                  {{ t("users.admin") }}
                </span>
                <span v-if="isWorkload" class="badge">
                  {{ t("users.workloadUser") }}
                </span>
              </div>
            </div>
          </div>
        </header>

        <!-- Workload identity users have no login of their own -->
        <section v-if="isWorkload" class="profile-workload">
          <h2>{{ t("profile.loginSection") }}</h2>
          <p>{{ t("profile.workloadLogin") }}</p>
        </section>

        <template v-else>
          <AuthSecuritySections />

          <div class="profile-credentials">
            <SigningKeysSection />
            <ApiKeysSection />
          </div>
        </template>

        <LoginRecordsTable
          :title="t('profile.recentLogins')"
          :user="userId"
          :empty-text="t('profile.recentLoginsEmpty')"
        />

        <!-- Log out everywhere -->
        <ConfirmModal
          :open="endSessionsOpen"
          :title="t('profile.logoutEverywhere')"
          :message="t('profile.logoutEverywhereConfirm')"
          danger
          :loading="endingSessions"
          :confirm-label="t('profile.logoutEverywhere')"
          :cancel-label="t('common.cancel')"
          @confirm="confirmEndSessions"
          @close="endSessionsOpen = false"
        />
      </EntityPage>

      <EmptyState
        v-else
        :title="t('resources.resourceNotFound')"
        :description="t('resources.resourceNotFoundHint')"
      />
    </PageGuard>
  </PageFrame>
</template>

<style scoped>
.profile-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.profile-identity {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}

.profile-identity > div {
  min-width: 0;
}

.profile-avatar {
  width: 52px;
  height: 52px;
  flex: none;
  border-radius: 14px;
  display: grid;
  place-items: center;
  background: var(--accent-weak);
  color: var(--accent-text);
  font-size: 1.4rem;
  font-weight: 700;
}

.profile-name {
  margin: 0;
  font-size: 1.35rem;
  overflow-wrap: anywhere;
}

.profile-badges {
  display: flex;
  gap: 6px;
  margin-top: 4px;
  flex-wrap: wrap;
}

.badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 600;
  background: var(--panel-3);
  color: var(--muted);
}

.badge--accent {
  background: var(--accent-weak);
  color: var(--accent-text);
}

.badge--danger {
  background: var(--danger-weak);
  color: var(--danger);
}

.profile-workload {
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 16px;
  background: var(--panel);
}

.profile-workload h2 {
  margin: 0 0 6px;
  font-size: 1rem;
}

.profile-workload p {
  margin: 0;
  color: var(--muted);
  font-size: 0.875rem;
  line-height: 1.6;
}

.profile-credentials {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
</style>
