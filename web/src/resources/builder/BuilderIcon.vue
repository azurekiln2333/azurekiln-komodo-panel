/** Builder icon. */
<script setup lang="ts">
import { computed } from "vue";
import { Wrench } from "lucide-vue-next";

const props = withDefaults(
  defineProps<{ id?: string; size?: string | number; noColor?: boolean }>(),
  { size: 16 },
);

const px = computed(() =>
  typeof props.size === "number" ? props.size : 16,
);
</script>

<template>
  <Wrench
    class="resource-icon"
    :size="px"
    :style="{ flex: '0 0 auto' }"
    aria-hidden="true"
  />
</template>
