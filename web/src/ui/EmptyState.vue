<script setup lang="ts">
/**
 * Empty / zero-resource state.
 *
 * Mirrors the reference `.empty` block: dashed border, centred illustration
 * tile, one-line title, a short explanation and up to two actions. Used for
 * "no resources yet", "nothing matched the filter", and "permission denied".
 */
withDefaults(
  defineProps<{
    title: string;
    message?: string;
    /** Render the dashed card frame (default) or a bare inline block. */
    framed?: boolean;
    /** Smaller padding for inline lists. */
    compact?: boolean;
  }>(),
  { framed: true, compact: false },
);
</script>

<template>
  <div class="ak-empty" :class="{ 'is-framed': framed, 'is-compact': compact }">
    <div v-if="$slots.icon" class="ak-empty-icon">
      <slot name="icon" />
    </div>
    <h3 class="ak-empty-title">{{ title }}</h3>
    <p v-if="message">{{ message }}</p>
    <slot />
    <div v-if="$slots.actions" class="ak-row">
      <slot name="actions" />
    </div>
  </div>
</template>

<style scoped>
.ak-empty:not(.is-framed) {
  border: 0;
  background: transparent;
  padding: 24px 16px;
}

.ak-empty.is-compact {
  padding: 24px 16px;
  gap: 8px;
}
</style>
