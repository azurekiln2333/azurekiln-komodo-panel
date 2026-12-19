<script setup lang="ts">
/**
 * Plain surface card. Like `Panel` but headless and content-first: used where
 * the card *is* the layout (summary tiles, resource cards, chart cards).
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
    class="card"
    :class="[{ interactive, [`tone-${tone}`]: tone !== 'none' }]"
  >
    <slot />
  </article>
</template>

<style scoped>
.card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  max-width: 100%;
  padding: 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--panel);
  overflow-wrap: anywhere;
  transition: border-color 140ms ease;
}

.card.interactive {
  cursor: pointer;
}

.card.interactive:hover {
  border-color: var(--border-strong);
}

.card.tone-ok {
  border-left: 3px solid var(--ok);
}

.card.tone-warn {
  border-left: 3px solid var(--warn);
}

.card.tone-danger {
  border-left: 3px solid var(--danger);
}

.card.tone-accent {
  border-left: 3px solid var(--accent);
}

@media (prefers-reduced-motion: reduce) {
  .card {
    transition: none;
  }
}
</style>
