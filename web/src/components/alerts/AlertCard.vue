<script setup lang="ts">
import { computed } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { useRouter } from "vue-router";
import { fmtDate, fmtUpperCamelcase } from "@/components/permissions/utils";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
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
</script>

<template>
  <div class="alert-card" :class="{ 'is-accent': props.accent, 'is-large': props.large }" @click="open">
    <div class="alert-card-first">
      <span class="alert-card-icon" :class="iconKind">●</span>
      <span class="alert-card-type">{{ fmtUpperCamelcase(props.alert.data.type) }}</span>
      <span class="alert-card-date ak-muted ak-small">{{ fmtDate(new Date(props.alert.ts)) }}</span>
    </div>
    <div v-if="props.large" class="alert-card-second">
      <ResourceLink
        v-if="!isSystem"
        :type="props.alert.target.type"
        :id="props.alert.target.id"
        :icon-size="14"
        class="alert-card-target"
        @click.stop
      />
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
.alert-card.is-large { padding: 14px 16px; gap: 8px; }
.alert-card-first { display: flex; align-items: center; gap: 8px; font-size: 13px; flex-wrap: wrap; min-width: 0; }
.alert-card-icon { flex: none; }
.alert-card-type { font-weight: 600; min-width: 0; overflow-wrap: anywhere; }
.alert-card-date { margin-left: auto; }
.alert-card-second { display: flex; align-items: center; justify-content: space-between; gap: 10px; color: var(--muted); flex-wrap: wrap; min-width: 0; }
.alert-card-target { min-width: 0; max-width: 100%; font-size: 12.5px; }
.alert-card-icon.ok { color: var(--ok); }
.alert-card-icon.warning { color: var(--warn); }
.alert-card-icon.critical { color: var(--danger); }
</style>
