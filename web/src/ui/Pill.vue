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
</script>

<template>
  <span
    class="pill"
    :class="[tone !== 'default' ? tone : '', small ? 'sm' : '']"
    :title="title"
  >
    <slot />
  </span>
</template>
