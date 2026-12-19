<script setup lang="ts">
/**
 * Square icon-only button.
 *
 * `label` is the accessible name and doubles as the hover title. It is
 * optional only because some call sites pass `aria-label` directly; the
 * resolved name is `label ?? ariaLabel ?? title`, and an icon button that
 * ends up with none of the three is a caller bug, not a silent skip.
 *
 * `variant="ghost"` renders the frameless topbar/login treatment so callers
 * can reuse the same primitive instead of falling back to a plain `<button>`.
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
  "icon-btn",
  props.variant === "ghost" ? "ghost" : "",
  props.active ? "active" : "",
  props.danger ? "danger" : "",
  props.size === "sm" ? "icon-sm" : props.size === "lg" ? "icon-lg" : "",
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
.icon-sm {
  width: 26px;
  height: 26px;
  border-radius: 6px;
}

.icon-lg {
  width: 34px;
  height: 34px;
}

/* Ghost keeps the hit area but drops the frame until hover/focus. */
.ghost {
  border-color: transparent;
  background: transparent;
  color: var(--muted);
}

.ghost:hover:not(:disabled) {
  background: var(--hover);
  color: var(--text);
}

.ghost.active {
  background: var(--accent-fixed);
  color: var(--accent-text);
}
</style>
