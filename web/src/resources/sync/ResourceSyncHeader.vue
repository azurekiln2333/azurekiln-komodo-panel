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
