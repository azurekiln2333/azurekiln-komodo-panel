/**
 * Resource Sync icon, tinted by state (`resourceSyncStateIntention`).
 */
<script setup lang="ts">
import { computed } from "vue";
import { RefreshCw } from "lucide-vue-next";
import { useResourceSync } from "./index";

const props = withDefaults(
  defineProps<{ id?: string; size?: string | number; noColor?: boolean }>(),
  { size: 16 },
);

const sync = useResourceSync(props.id);

const px = computed(() =>
  typeof props.size === "number" ? props.size : 16,
);

const color = computed(() => {
  if (props.noColor) return undefined;
  switch (sync?.info?.state) {
    case "Ok":
      return "var(--ok)";
    case "Syncing":
      return "var(--warn)";
    case "Pending":
      return "var(--muted)";
    case "Failed":
      return "var(--danger)";
    default:
      return "var(--faint)";
  }
});
</script>

<template>
  <RefreshCw
    class="resource-icon"
    :size="px"
    :style="{ color, flex: '0 0 auto' }"
    aria-hidden="true"
  />
</template>
