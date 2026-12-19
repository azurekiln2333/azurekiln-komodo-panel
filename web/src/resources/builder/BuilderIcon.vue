/** Builder icon. */
<script setup lang="ts">
withDefaults(defineProps<{ id?: string; size?: string | number; noColor?: boolean }>(), {
  size: "1rem",
});
</script>

<template>
  <span
    class="resource-icon"
    :style="{ fontSize: typeof size === 'number' ? `${size}px` : size }"
    aria-hidden="true"
  >
    ⚙
  </span>
</template>
