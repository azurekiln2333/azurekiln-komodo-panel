<script setup lang="ts">
/**
 * Top-level page container.
 *
 * Every route renders inside one `<PageFrame>` so page rhythm (gap, max width,
 * breadcrumb placement) is a single decision rather than forty.
 */
withDefaults(
  defineProps<{
    title?: string;
    subtitle?: string;
    /** Constrain the content column width. */
    narrow?: boolean;
  }>(),
  { narrow: false },
);
</script>

<template>
  <div class="ak-stack" :class="{ narrow }">
    <div v-if="$slots.breadcrumbs" class="page-frame-breadcrumbs">
      <slot name="breadcrumbs" />
    </div>

    <header v-if="title || subtitle || $slots.header" class="ak-row-between page-frame-head">
      <slot name="header">
        <div class="page-frame-head-text">
          <h1 v-if="title" class="ak-page-title">{{ title }}</h1>
          <p v-if="subtitle" class="page-frame-sub">{{ subtitle }}</p>
        </div>
      </slot>
      <div v-if="$slots.actions" class="ak-row page-frame-actions">
        <slot name="actions" />
      </div>
    </header>

    <slot />
  </div>
</template>

<style scoped>
.ak-stack.narrow > :not(:first-child) {
  max-width: 880px;
}

.page-frame-breadcrumbs {
  min-width: 0;
  margin-bottom: -8px;
}

.page-frame-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 12px;
  min-width: 0;
}

.page-frame-head-text {
  flex: 1 1 260px;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 2px;
  min-width: 0;
}

.page-frame-head-text h1 {
  color: var(--ak-ink);
  font-size: 20px;
  font-weight: 650;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.page-frame-sub {
  color: var(--ak-muted);
  font-size: 12.5px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.page-frame-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
</style>
