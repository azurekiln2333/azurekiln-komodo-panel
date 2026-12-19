<script setup lang="ts">
/**
 * AzureKiln button.
 *
 * Renders `<button>` by default, `<a>` when `to`/`href` is set, and a
 * `RouterLink` when `to` is an internal route — so navigation keeps SPA
 * semantics without each caller branching on markup itself.
 *
 * `icon` accepts either a placement keyword (`"left"` / `"right"` / `"none"`)
 * or a lucide component, which is rendered as a 16px leading glyph. When
 * `loading` is set the glyph becomes a spinner and both click and navigation
 * are suppressed, so a double submit cannot happen.
 */
import { computed, type Component } from "vue";
import { RouterLink } from "vue-router";

const props = withDefaults(
  defineProps<{
    variant?: "default" | "primary" | "ghost" | "danger" | "secondary" | "link";
    size?: "sm" | "md" | "lg";
    /** Internal route: renders a RouterLink. */
    to?: string;
    /** External URL: renders an <a>. */
    href?: string;
    type?: "button" | "submit" | "reset";
    disabled?: boolean;
    block?: boolean;
    /** Icon placement, or a component rendered as a leading glyph. */
    icon?: "left" | "right" | "none" | Component;
    /** In-flight state: spinner glyph, inert button. */
    loading?: boolean;
    title?: string;
    ariaLabel?: string;
    target?: string;
  }>(),
  {
    variant: "default",
    size: "md",
    type: "button",
    disabled: false,
    block: false,
    icon: "none",
    loading: false,
  },
);

/** The icon prop was given a component rather than a placement keyword. */
const iconComponent = computed<Component | null>(() => {
  if (typeof props.icon === "string") return null;
  return props.icon ?? null;
});

/** `<Loader2>` stands in for the glyph while a request is in flight. */
const isBusy = computed(() => props.loading);

const isInert = computed(() => props.disabled || props.loading);

const classes = computed(() => [
  "btn",
  props.variant !== "default" ? props.variant : "",
  props.size !== "md" ? props.size : "",
  props.block ? "block" : "",
  isBusy.value ? "is-loading" : "",
  props.to || props.href ? "btn-link" : "",
]);
</script>

<template>
  <RouterLink
    v-if="to"
    :to="to"
    :class="classes"
    :title="title"
    :aria-label="ariaLabel"
    :aria-busy="isBusy || undefined"
    :aria-disabled="isInert || undefined"
    :tabindex="isInert ? -1 : undefined"
    @click="isInert ? $event.preventDefault() : undefined"
  >
    <span v-if="isBusy" class="btn-spinner" aria-hidden="true"></span>
    <component :is="iconComponent" v-else-if="iconComponent" :size="16" aria-hidden="true" />
    <slot name="icon-left" />
    <slot />
    <slot name="icon-right" />
  </RouterLink>

  <a
    v-else-if="href"
    :href="href"
    :class="classes"
    :title="title"
    :aria-label="ariaLabel"
    :aria-busy="isBusy || undefined"
    :aria-disabled="isInert || undefined"
    :tabindex="isInert ? -1 : undefined"
    :target="target"
    :rel="target === '_blank' ? 'noreferrer noopener' : undefined"
  >
    <span v-if="isBusy" class="btn-spinner" aria-hidden="true"></span>
    <component :is="iconComponent" v-else-if="iconComponent" :size="16" aria-hidden="true" />
    <slot name="icon-left" />
    <slot />
    <slot name="icon-right" />
  </a>

  <button
    v-else
    :type="type"
    :class="classes"
    :disabled="isInert"
    :title="title"
    :aria-label="ariaLabel"
    :aria-busy="isBusy || undefined"
  >
    <span v-if="isBusy" class="btn-spinner" aria-hidden="true"></span>
    <component :is="iconComponent" v-else-if="iconComponent" :size="16" aria-hidden="true" />
    <slot name="icon-left" />
    <slot />
    <slot name="icon-right" />
  </button>
</template>

<style scoped>
/* Anchors styled as buttons must not take the link underline. */
.btn-link {
  text-decoration: none;
}

.btn-link:hover {
  text-decoration: none;
}

.btn-link[aria-disabled="true"] {
  opacity: 0.55;
  pointer-events: none;
}

/* The spinner is the same 16px box as a lucide glyph, so layout never jumps. */
.btn-spinner {
  flex: none;
  width: 16px;
  height: 16px;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: btn-spin 700ms linear infinite;
  opacity: 0.85;
}

@keyframes btn-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .btn-spinner {
    animation-duration: 2s;
  }
}
</style>
