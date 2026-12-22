<script setup lang="ts">
/**
 * Monospace value with a trailing copy button — the pairing used for IDs,
 * image digests, webhook URLs and API endpoints.
 */
import CopyButton from "./CopyButton.vue";

withDefaults(
  defineProps<{
    value: string;
    /** Truncate long values with an ellipsis (default: wrap). */
    truncate?: boolean;
    /** Max width for truncation, e.g. "240px". */
    maxWidth?: string;
    /** Render nothing but the copy button when the value is empty. */
    hideWhenEmpty?: boolean;
  }>(),
  { truncate: false, hideWhenEmpty: true },
);
</script>

<template>
  <span
    v-if="!hideWhenEmpty || value"
    class="ak-copy-text"
    :style="maxWidth ? { maxWidth } : undefined"
  >
    <span class="ak-copy-text-value" :class="{ 'ak-truncate': truncate }">{{ value }}</span>
    <CopyButton :content="value" size="sm" />
  </span>
</template>

<style scoped>
/* Webui styles `.ak-copy-text` (row) but the value itself needs to grow and
 * clip inside it; without this the long value pushes the copy button out. */
.ak-copy-text-value {
  min-width: 0;
  overflow-wrap: anywhere;
}
</style>
