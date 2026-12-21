<script setup lang="ts">
/**
 * One labelled group of config fields. Sections are how Komodo groups a
 * resource config (General, Deploy, Build, ...); they render the group title,
 * an optional description, and the fields as children.
 */
withDefaults(
  defineProps<{
    title: string;
    description?: string;
    /** Hide the title but keep the group semantics (single-field groups). */
    labelHidden?: boolean;
  }>(),
  { labelHidden: false },
);
</script>

<template>
  <section class="ak-config-section">
    <header v-if="!labelHidden" class="ak-config-section-head">
      <h3 class="ak-config-section-title">{{ title }}</h3>
      <slot name="actions" />
    </header>
    <p v-if="description" class="ak-hint">{{ description }}</p>
    <slot />
  </section>
</template>
