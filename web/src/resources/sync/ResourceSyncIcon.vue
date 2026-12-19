/**
 * Resource Sync icon, tinted by state (`resourceSyncStateIntention`).
 */
<script setup lang="ts">
import { computed } from "vue";
import { useResourceSync } from "./index";

const props = withDefaults(
  defineProps<{ id?: string; size?: string | number; noColor?: boolean }>(),
  { size: "1rem" },
);

const sync = useResourceSync(props.id);

const intention = computed(() => {
  if (props.noColor) return undefined;
  switch (sync?.info?.state) {
    case "Ok":
      return "good";
    case "Syncing":
      return "warning";
    case "Pending":
      return "neutral";
    case "Failed":
      return "critical";
    default:
      return "unknown";
  }
});
</script>

<template>
  <span
    class="resource-icon"
    :class="intention && `resource-icon--${intention}`"
    :style="{ fontSize: typeof size === 'number' ? `${size}px` : size }"
    aria-hidden="true"
  >
    ⇄
  </span>
</template>
