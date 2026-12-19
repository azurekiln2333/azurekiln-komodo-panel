<script setup lang="ts">
/**
 * Bordered card with a title row and optional actions — the standard wrapper
 * for a block of related content inside a page (Inspect, Logs, Info, ...).
 *
 * `loading` dims the card and shows a spinner in the head rather than
 * swapping the body out, so a refetch does not collapse the layout.
 */
withDefaults(
  defineProps<{
    title?: string;
    /** Extra classes on the head row. */
    icon?: boolean;
    loading?: boolean;
    /** Suppress the head entirely. */
    hideHead?: boolean;
  }>(),
  { loading: false, hideHead: false },
);
</script>

<template>
  <section class="section-card" :class="{ 'is-pending': loading }">
    <header v-if="!hideHead && (title || $slots.actions || $slots.titleRight)" class="section-card-head">
      <slot name="title">
        <h3 v-if="title">
          <slot name="icon" />
          {{ title }}
        </h3>
      </slot>
      <span v-if="loading" class="head-spinner" role="status">
        <svg
          class="icon spin"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <path d="M21 12a9 9 0 1 1-6.2-8.56" />
        </svg>
      </span>
      <div v-if="$slots.actions || $slots.titleRight" class="actions">
        <slot name="titleRight" />
        <slot name="actions" />
      </div>
    </header>

    <slot />
  </section>
</template>

<style scoped>
.head-spinner {
  display: inline-flex;
  color: var(--muted);
}
</style>
