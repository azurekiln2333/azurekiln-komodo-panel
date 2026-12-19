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
  <div class="empty" :class="{ framed, compact }">
    <div v-if="$slots.icon" class="empty-illustration">
      <slot name="icon" />
    </div>
    <h3>{{ title }}</h3>
    <p v-if="message">{{ message }}</p>
    <slot />
    <div v-if="$slots.actions" class="row">
      <slot name="actions" />
    </div>
  </div>
</template>

<style scoped>
.empty:not(.framed) {
  border: 0;
  background: transparent;
  padding: 24px 16px;
}

.empty.compact {
  padding: 24px 16px;
  gap: 8px;
}
</style>
