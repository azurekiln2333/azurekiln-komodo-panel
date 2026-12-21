<script setup lang="ts">
/**
 * Plain surface card. Like `Panel` but headless and content-first: used where
 * the card *is* the layout (summary tiles, resource cards, chart cards).
 *
 * Styling comes from `@azurekiln/webui`: `.ak-card` with `is-interactive` and
 * `is-tone-*` modifiers.
 */
withDefaults(
  defineProps<{
    /** Adds hover affordance (border darkens, subtle lift of border only). */
    interactive?: boolean;
    /** Semantic accent along the left edge. */
    tone?: "none" | "ok" | "warn" | "danger" | "accent";
  }>(),
  { interactive: false, tone: "none" },
);
</script>

<template>
  <article
    class="ak-card"
    :class="[
      {
        'is-interactive': interactive,
        'is-subtle': tone === 'none' ? false : true,
      },
      tone !== 'none' ? `is-tone-${tone}` : '',
    ]"
  >
    <slot />
  </article>
</template>

<style scoped>
.ak-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  max-width: 100%;
  overflow-wrap: anywhere;
}

.ak-card.is-interactive {
  cursor: pointer;
}

.ak-card.is-tone-ok {
  border-left: 3px solid var(--ak-ok);
}

.ak-card.is-tone-warn {
  border-left: 3px solid var(--ak-warn);
}

.ak-card.is-tone-danger {
  border-left: 3px solid var(--ak-danger);
}

.ak-card.is-tone-accent {
  border-left: 3px solid var(--ak-accent);
}
</style>
