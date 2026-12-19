/** Alerter icon, tinted by enabled state (`Good` / `Critical`). */
<script setup lang="ts">
import { computed } from "vue";
import { Bell } from "lucide-vue-next";
import { useAlerter } from "./index";

const props = withDefaults(
  defineProps<{ id?: string; size?: string | number; noColor?: boolean }>(),
  { size: 16 },
);

const alerter = useAlerter(props.id);

const px = computed(() =>
  typeof props.size === "number" ? props.size : 16,
);

const color = computed(() => {
  if (props.noColor) return undefined;
  return alerter?.info?.enabled ? "var(--ok)" : "var(--danger)";
});
</script>

<template>
  <Bell
    class="resource-icon"
    :size="px"
    :style="{ color, flex: '0 0 auto' }"
    aria-hidden="true"
  />
</template>
