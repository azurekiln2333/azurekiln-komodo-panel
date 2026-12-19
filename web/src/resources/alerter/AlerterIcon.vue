/** Alerter icon, tinted by enabled state (`Good` / `Critical`). */
<script setup lang="ts">
import { computed } from "vue";
import { useAlerter } from "./index";

const props = withDefaults(
  defineProps<{ id?: string; size?: string | number; noColor?: boolean }>(),
  { size: "1rem" },
);

const alerter = useAlerter(props.id);
const intention = computed(() => {
  if (props.noColor) return undefined;
  return alerter?.info?.enabled ? "good" : "critical";
});
</script>

<template>
  <span
    class="resource-icon"
    :class="intention && `resource-icon--${intention}`"
    :style="{ fontSize: typeof size === 'number' ? `${size}px` : size }"
    aria-hidden="true"
  >
    ⚡
  </span>
</template>
