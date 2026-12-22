/**
 * Resource Sync page header: name (inline rename via the shared header),
 * state badge, source, last sync.
 */
<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { StatusBadge } from "@/ui";
import FileSource from "@/components/common/FileSource.vue";
import { useFullResourceSync, useResourceSync } from "./index";

const props = defineProps<{ id: string }>();
const { t } = useI18n();

const sync = useResourceSync(props.id);
const full = useFullResourceSync(props.id);

const intention = computed(() => {
  switch (sync?.info?.state) {
    case "Ok":
      return "Good";
    case "Syncing":
      return "Warning";
    case "Pending":
      return "Neutral";
    case "Failed":
      return "Critical";
    default:
      return "Unknown";
  }
});

const tone = computed(() => {
  switch (intention.value) {
    case "Good":
      return "running";
    case "Warning":
      return "warning";
    case "Critical":
      return "error";
    default:
      return "unknown";
  }
});

const lastSync = computed(() => {
  const ts = full.value?.info?.last_sync_ts;
  return ts ? new Date(Number(ts)).toLocaleString() : t("Never");
});
</script>

<template>
  <header class="resource-sync-header">
    <div class="resource-sync-header__lead">
      <span class="resource-sync-header__icon" aria-hidden="true">⇄</span>
      <div>
        <h1 class="resource-sync-header__name">{{ sync?.name ?? props.id }}</h1>
        <div class="resource-sync-header__meta">
          <StatusBadge :label="t(sync?.info?.state ?? 'Unknown')" :tone="tone" />
          <FileSource :info="sync?.info" />
          <span class="ak-muted">{{ t("Last sync") }}: {{ lastSync }}</span>
        </div>
      </div>
    </div>
    <div class="resource-sync-header__actions"><slot name="actions" /></div>
  </header>
</template>

<style scoped>
.resource-sync-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
}

.resource-sync-header__lead {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  flex: 1 1 260px;
  min-width: 0;
}

.resource-sync-header__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 36px;
  width: 36px;
  height: 36px;
  border-radius: var(--ak-radius-md);
  background: var(--ak-primary-soft);
  color: var(--ak-primary-text);
  font-size: 17px;
}

.resource-sync-header__name {
  color: var(--ak-ink);
  font-size: 18px;
  font-weight: 650;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.resource-sync-header__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 2px;
  min-width: 0;
  color: var(--ak-muted);
  font-size: 12.5px;
  line-height: 1.6;
}

.resource-sync-header__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
</style>
