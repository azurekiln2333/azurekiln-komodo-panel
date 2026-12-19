<script setup lang="ts">
/**
 * Bordered content panel with an optional head (title + icon + actions) and
 * a body. The workhorse container for dashboard and detail sections.
 */
withDefaults(
  defineProps<{
    /** Renders the head when a title or the `actions` slot is present. */
    title?: string;
    subtitle?: string;
    /** Tightens padding for nested panels. */
    compact?: boolean;
    /** Adds a subtle panel-2 fill instead of the plain surface. */
    subtle?: boolean;
  }>(),
  { compact: false, subtle: false },
);
</script>

<template>
  <section class="panel" :class="{ 'panel-subtle': subtle }">
    <header v-if="title || subtitle || $slots.actions" class="panel-head">
      <slot name="icon" />
      <div v-if="title || subtitle" class="grow">
        <h2 v-if="title">{{ title }}</h2>
        <p v-if="subtitle" class="small muted">{{ subtitle }}</p>
      </div>
      <slot name="actions" />
    </header>
    <div :class="compact ? 'panel-body compact' : 'panel-body'">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.panel-body.compact {
  padding-top: 4px;
}
</style>
