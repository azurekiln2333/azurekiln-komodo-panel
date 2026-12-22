<script setup lang="ts">
/**
 * Bordered card with a title row and optional actions — the standard wrapper
 * for a block of related content inside a page (Inspect, Logs, Info, ...).
 *
 * `loading` dims the card and shows a spinner in the head rather than
 * swapping the body out, so a refetch does not collapse the layout.
 *
 * Styling comes from `@azurekiln/webui`: `.ak-card`, `.ak-card-head`,
 * `.ak-card-title`, `.ak-card-actions`, `.ak-card-body` (owns the padding).
 */
import { Loader2 } from "@/ui/ak-icons";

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
  <section class="ak-card" :class="{ 'is-pending': loading }">
    <header
      v-if="!hideHead && (title || $slots.actions || $slots.titleRight)"
      class="ak-card-head"
    >
      <slot name="title">
        <h3 v-if="title" class="ak-card-title">
          <slot name="icon" />
          {{ title }}
        </h3>
      </slot>
      <span v-if="loading" class="ak-head-spinner" role="status">
        <Loader2 class="ak-spin" :size="16" aria-hidden="true" />
      </span>
      <div v-if="$slots.actions || $slots.titleRight" class="ak-card-actions">
        <slot name="titleRight" />
        <slot name="actions" />
      </div>
    </header>

    <div class="ak-card-body">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.ak-head-spinner {
  display: inline-flex;
  color: var(--ak-muted);
}

/* `loading` keeps the card in place while a refetch answers. */
.ak-card.is-pending {
  opacity: 0.72;
}
</style>
