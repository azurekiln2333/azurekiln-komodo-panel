<script setup lang="ts">
/**
 * Square icon-only button.
 *
 * `label` is the accessible name and doubles as the hover title. It is
 * optional only because some call sites pass `aria-label` directly; the
 * resolved name is `label ?? ariaLabel ?? title`, and an icon button that
 * ends up with none of the three is a caller bug, not a silent skip.
 *
 * Styling comes from `@azurekiln/webui`: `.ak-icon-btn` with `is-active`,
 * `is-danger`, `is-sm` modifiers.
 */
import { computed } from "vue";

const props = withDefaults(
  defineProps<{
    /** Accessible name; also the title tooltip. */
    label?: string;
    /** Optional different tooltip (defaults to `label`). */
    title?: string;
    /** Accessible name when `label` is omitted. */
    ariaLabel?: string;
    /** Frameless treatment for topbars and page corners. */
    variant?: "default" | "ghost";
    disabled?: boolean;
    /** Renders the active (accent-filled) state. */
    active?: boolean;
    danger?: boolean;
    type?: "button" | "submit";
    size?: "sm" | "md" | "lg";
  }>(),
  {
    type: "button",
    variant: "default",
    disabled: false,
    active: false,
    danger: false,
    size: "md",
  },
);

/** One name, whichever prop the call site chose. */
const accessibleName = computed(
  () => props.label ?? props.ariaLabel ?? props.title ?? "",
);

const tooltip = computed(() => props.title ?? props.label);

const classes = computed(() => [
  "ak-icon-btn",
  props.variant === "ghost" ? "is-ghost" : "",
  props.active ? "is-active" : "",
  props.danger ? "is-danger" : "",
  props.size === "sm" ? "is-sm" : props.size === "lg" ? "is-lg" : "",
]);
</script>

<template>
  <button
    :type="type"
    :class="classes"
    :disabled="disabled"
    :aria-label="accessibleName || undefined"
    :title="tooltip"
    :aria-pressed="active || undefined"
    @click.stop="$emit('click', $event)"
  >
    <slot />
  </button>
</template>

<style scoped>
/* Ghost keeps the hit area but drops the frame until hover/focus. */
.is-ghost {
  border-color: transparent;
  background: transparent;
  color: var(--ak-muted, var(--muted));
}

.is-ghost:hover:not(:disabled) {
  background: var(--ak-hover, var(--hover));
  color: var(--ak-text, var(--text));
}

.is-ghost.is-active {
  background: var(--ak-accent-soft, var(--accent-fixed));
  color: var(--ak-accent, var(--accent-text));
}
</style>
