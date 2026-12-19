<script setup lang="ts">
/**
 * A single labelled config row: label + description on the left, the control
 * on the right (stacks on narrow screens). Using it everywhere keeps the
 * two-column config grid aligned down the page.
 */
withDefaults(
  defineProps<{
    label?: string;
    description?: string;
    /** Label column may be hidden when the control carries its own headings. */
    labelHidden?: boolean;
  }>(),
  { labelHidden: false },
);
</script>

<template>
  <div class="config-item">
    <div v-if="!labelHidden && (label || $slots.label || $slots.description)" class="config-item-text">
      <div class="config-item-label">
        <slot name="label">{{ label }}</slot>
      </div>
      <div v-if="description || $slots.description" class="config-item-desc">
        <slot name="description">{{ description }}</slot>
      </div>
    </div>
    <div class="config-item-control">
      <slot />
    </div>
  </div>
</template>
