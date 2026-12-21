<script setup lang="ts">
/**
 * Small inline chip. `tone` mirrors the base `.pill` modifiers so a status
 * strip never needs bespoke CSS.
 */
withDefaults(
  defineProps<{
    tone?: "default" | "ok" | "accent" | "warn" | "danger";
    /** 20px tall instead of 24px. */
    small?: boolean;
    title?: string;
  }>(),
  { tone: "default", small: false },
);

const TONE_CLASS: Record<string, string> = {
  default: "",
  ok: "is-success",
  accent: "is-primary",
  warn: "is-warning",
  danger: "is-danger",
};
</script>

<template>
  <span
    class="ak-badge"
    :class="[TONE_CLASS[tone], small ? 'is-sm' : '']"
    :title="title"
  >
    <slot />
  </span>
</template>
