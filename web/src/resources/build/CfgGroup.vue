<template>
  <div class="cfg-group" :class="{ 'cfg-group-bordered': withBorder }">
    <header v-if="!labelHidden" class="cfg-group-head">
      <div class="cfg-group-titles">
        <h3 class="cfg-group-label">{{ label }}</h3>
        <p v-if="description" class="cfg-group-desc">{{ description }}</p>
      </div>
      <div class="cfg-group-actions"><slot name="actions" /></div>
    </header>
    <div v-if="!hidden" class="cfg-group-body">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
/** One labeled group of config rows. Mirrors mogh_ui's `Config.Section`. */
withDefaults(
  defineProps<{
    label?: string;
    description?: string;
    labelHidden?: boolean;
    hidden?: boolean;
    withBorder?: boolean;
  }>(),
  {
    label: "",
    description: "",
    labelHidden: false,
    hidden: false,
    withBorder: false,
  },
);
</script>
