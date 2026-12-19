<template>
  <div class="cfg-row" :class="{ 'cfg-row-disabled': disabled }">
    <div class="cfg-row-label">
      <div class="cfg-row-label-main">
        <slot name="label">{{ label }}</slot>
      </div>
      <p v-if="description" class="cfg-row-desc">{{ description }}</p>
    </div>
    <div class="cfg-row-control" :class="{ 'cfg-row-control-wide': wide }">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
/** One config row: label + description on the left, control on the right. */
withDefaults(
  defineProps<{
    label?: string;
    description?: string;
    disabled?: boolean;
    wide?: boolean;
  }>(),
  { label: "", description: "", disabled: false, wide: false },
);
</script>
