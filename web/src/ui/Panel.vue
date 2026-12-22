<script setup lang="ts">
/**
 * Bordered content panel with an optional head (title + icon + actions) and
 * a body. The workhorse container for dashboard and detail sections.
 *
 * Styling comes from `@azurekiln/webui`: `.ak-card`, `.ak-card-head`,
 * `.ak-card-title`, `.ak-card-actions`, `.ak-card-body`.
 */
withDefaults(
  defineProps<{
    /** Renders the head when a title or the `actions` slot is present. */
    title?: string;
    subtitle?: string;
    /** Tightens padding for nested panels. */
    compact?: boolean;
    /** Adds a subtle fill instead of the plain surface. */
    subtle?: boolean;
  }>(),
  { compact: false, subtle: false },
);
</script>

<template>
  <section class="ak-card" :class="{ 'is-subtle': subtle }">
    <header v-if="title || subtitle || $slots.actions" class="ak-card-head">
      <slot name="icon" />
      <div v-if="title || subtitle" class="ak-card-title">
        <h2 v-if="title">{{ title }}</h2>
        <p v-if="subtitle" class="ak-small ak-muted">{{ subtitle }}</p>
      </div>
      <div v-if="$slots.actions" class="ak-card-actions">
        <slot name="actions" />
      </div>
    </header>
    <div class="ak-card-body" :class="{ 'is-compact': compact }">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.ak-card-body.is-compact {
  padding-top: 4px;
}

/* WebUI sizes `.ak-card-title` on the div; the `h2` inside would otherwise
 * pick up the browser default (1.5em bold) and grow past the card header. */
.ak-card-title h2 {
  margin: 0;
  font: inherit;
  line-height: inherit;
}

/* `.ak-card-head` is `justify-content: space-between`: with no icon slot
 * before the title, `space-between` alone pushes the title to the far
 * right. Let the title take the free space so it stays left-aligned. */
.ak-card-title {
  margin-right: auto;
  min-width: 0;
}
</style>
