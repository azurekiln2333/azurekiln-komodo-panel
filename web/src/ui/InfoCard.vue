<script setup lang="ts">
/**
 * Label / value readout tile. Used in resource info rows (CPU model, uptime,
 * version, node count) where the value is text rather than a live bar.
 *
 * Styling comes from `@azurekiln/webui`: `.ak-info-card`, `.ak-info-card-label`,
 * `.ak-info-card-value`, `.ak-info-card-sub`.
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
  <div class="ak-info-card">
    <span class="ak-info-card-label">{{ label }}</span>
    <span class="ak-info-card-value" :class="{ 'ak-mono': mono }">
      <slot>{{ value }}</slot>
    </span>
    <span v-if="sub" class="ak-info-card-sub">{{ sub }}</span>
  </div>
</template>

<style scoped>
.ak-info-card-value.ak-mono {
  font-family: var(--ak-mono);
  font-size: 14px;
  font-weight: 600;
}
</style>
