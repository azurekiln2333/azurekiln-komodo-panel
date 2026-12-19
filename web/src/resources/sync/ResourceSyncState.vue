/** Resource Sync state badge (`ResourceSyncState` -> AzureKiln intention). */
<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { StatusBadge, type StatusTone } from "@/ui";
import { useResourceSync } from "./index";

const props = defineProps<{ id: string }>();
const { t } = useI18n();
const sync = useResourceSync(props.id);

const tone = computed<StatusTone>(() => {
  switch (sync?.info?.state) {
    case "Ok":
      return "running";
    case "Syncing":
    case "Pending":
      return "building";
    case "Failed":
      return "error";
    default:
      return "unknown";
  }
});
</script>

<template>
  <StatusBadge
    v-if="sync?.info?.state"
    :label="t(sync.info.state)"
    :tone="tone"
  />
</template>
