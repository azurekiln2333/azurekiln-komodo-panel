<script setup lang="ts">
/**
 * Label / value readout tile. Used in resource info rows (CPU model, uptime,
 * version, node count) where the value is text rather than a live bar.
 */
withDefaults(
  defineProps<{
    label: string;
    value?: string | number;
    sub?: string;
    /** Use the monospace face for the value (hashes, IDs, versions). */
    mono?: boolean;
  }>(),
  { mono: false },
);
</script>

<template>
  <div class="info-card">
    <span class="info-card-label">{{ label }}</span>
    <span class="info-card-value" :class="{ mono }">
      <slot>{{ value }}</slot>
    </span>
    <span v-if="sub" class="info-card-sub">{{ sub }}</span>
  </div>
</template>

<style scoped>
/* .info-card-value in console.css takes 650 weight; mono keeps its size. */
.info-card-value.mono {
  font-family: var(--mono);
  font-size: 14px;
  font-weight: 600;
}
</style>
