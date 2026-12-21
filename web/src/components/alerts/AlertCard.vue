<script setup lang="ts">
import { computed } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { useRouter } from "vue-router";
import { fmtDate, fmtUpperCamelcase, usableResourcePath } from "@/components/permissions/utils";
import AlertLevelBadge from "./AlertLevelBadge.vue";

const props = defineProps<{ alert: Types.Alert; large?: boolean; accent?: boolean }>();
const { t } = useI18n();
const router = useRouter();

const alertId = computed(() => props.alert._id?.$oid ?? "");
const isSystem = computed(() => props.alert.target.type === "System");

const iconKind = computed(() => {
  if (props.alert.resolved) return "ok";
  if (props.alert.level === Types.SeverityLevel.Critical) return "critical";
  return "warning";
});

function open() {
  if (alertId.value) router.push(`/alerts/${alertId.value}`);
}
function openTarget() {
  if (isSystem.value) return;
  router.push(`/${usableResourcePath(props.alert.target.type)}/${props.alert.target.id}`);
}
</script>

<template>
  <div class="alert-card" :class="{ 'is-accent': props.accent, 'is-large': props.large }" @click="open">
    <div class="alert-card-first">
      <span class="alert-card-icon" :class="iconKind">●</span>
      <span class="alert-card-type">{{ fmtUpperCamelcase(props.alert.data.type) }}</span>
      <span class="alert-card-date ak-muted ak-small">{{ fmtDate(new Date(props.alert.ts)) }}</span>
    </div>
    <div v-if="props.large" class="alert-card-second">
      <button v-if="!isSystem" type="button" class="link-btn" @click.stop="openTarget">
        {{ props.alert.target.type }} · {{ props.alert.target.id }}
      </button>
      <span v-else class="ak-muted">{{ t("alerts.system") }}</span>
      <AlertLevelBadge :level="props.alert.level" />
    </div>
  </div>
</template>

<style scoped>
.alert-card {
  display: grid;
  gap: 4px;
  padding: 10px 14px;
  cursor: pointer;
  border-bottom: 1px solid var(--border);
  transition: background 150ms ease;
}
.alert-card:hover { background: var(--hover); }
.alert-card.is-accent { background: var(--panel-2); }
.alert-card-first { display: flex; align-items: center; gap: 8px; font-size: 13px; }
.alert-card-type { font-weight: 600; }
.alert-card-date { margin-left: auto; }
.alert-card-second { display: flex; align-items: center; justify-content: space-between; gap: 10px; color: var(--muted); }
.alert-card-icon.ok { color: var(--ok); }
.alert-card-icon.warning { color: var(--warn); }
.alert-card-icon.critical { color: var(--danger); }
.link-btn {
  border: 0;
  background: transparent;
  color: var(--accent-text);
  font: inherit;
  padding: 0;
  cursor: pointer;
}
.link-btn:hover { text-decoration: underline; }
</style>
