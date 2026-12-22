/**
 * `Info.LastSync`: the timestamp of the last applied sync, or "Never".
 */
<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { useResourceSync } from "./index";

const props = defineProps<{ id: string }>();
const { t } = useI18n();
const sync = useResourceSync(props.id);
const lastSync = computed(() => {
  const ts = sync?.info?.last_sync_ts;
  return ts ? new Date(Number(ts)).toLocaleString() : t("Never");
});
</script>

<template>
  <span class="sync-last-sync ak-small ak-nowrap">{{ lastSync }}</span>
</template>

<style scoped>
.sync-last-sync {
  color: var(--ak-ink-2);
  overflow-wrap: anywhere;
}
</style>
