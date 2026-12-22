<script setup lang="ts">
import { computed } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";

const props = defineProps<{ user?: Types.User; userId?: string }>();
const { t } = useI18n();

const resolved = computed<Types.User | undefined>(() => {
  if (props.user) return props.user;
  return undefined;
});

const username = computed(() => resolved.value?.username ?? props.userId ?? "—");
const enabled = computed(() => !!resolved.value?.enabled);
const level = computed(() => {
  if (resolved.value?.super_admin) return t("users.levelSuperAdmin");
  if (resolved.value?.admin) return t("users.levelAdmin");
  return t("users.levelUser");
});
const typeLabel = computed(() => {
  const type = resolved.value?.config?.type;
  switch (type) {
    case "Local":
      return t("users.typeLocal");
    case "Service":
      return t("users.typeService");
    case "External":
      return t("users.typeExternal");
    case "Workload":
      return t("users.typeWorkload");
    default:
      return t("common.unknown");
  }
});

const initials = computed(() => username.value.slice(0, 2).toUpperCase());
const avatar = computed(() => {
  const config = resolved.value?.config;
  if (config?.type === "External") {
    const providerId = config.data.provider_id;
    const login = resolved.value?.external_logins?.find((item) => item.provider_id === providerId);
    return login?.avatar_url;
  }
  return resolved.value?.external_logins?.find((item) => item.avatar_url)?.avatar_url;
});
</script>

<template>
  <div class="user-header ak-card">
    <div class="user-header-main">
      <div class="user-avatar">
        <img v-if="avatar" :src="avatar" :alt="username" />
        <span v-else>{{ initials }}</span>
      </div>
      <div class="user-header-text">
        <div class="user-header-name-row">
          <h2 class="user-header-name">{{ username }}</h2>
          <span class="ak-badge" :class="enabled ? 'is-success' : 'is-danger'">
            {{ enabled ? t("common.enabled") : t("common.disabled") }}
          </span>
        </div>
        <div class="user-header-meta">
          <span>{{ t("users.level") }}: <b>{{ level }}</b></span>
          <span>{{ t("users.type") }}: <b>{{ typeLabel }}</b></span>
        </div>
      </div>
    </div>
    <div class="user-header-actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<style scoped>
.user-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 16px;
}
.user-header-main { display: flex; align-items: center; gap: 14px; min-width: 0; flex: 1 1 220px; }
.user-avatar {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  flex: none;
  overflow: hidden;
  border-radius: var(--radius);
  background: var(--accent-weak);
  color: var(--accent-text);
  font-weight: 700;
}
.user-avatar img { width: 100%; height: 100%; object-fit: cover; }
.user-header-text { min-width: 0; }
.user-header-name-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.user-header-name { font-size: 20px; font-weight: 700; overflow-wrap: anywhere; min-width: 0; }
.user-header-meta { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; color: var(--muted); font-size: 12.5px; margin-top: 4px; }
.user-header-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
</style>
