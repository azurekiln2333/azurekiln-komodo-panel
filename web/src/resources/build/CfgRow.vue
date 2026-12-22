<template>
  <div class="cfg-row" :class="{ 'cfg-row-disabled': disabled }">
    <div class="cfg-row-label">
      <div class="cfg-row-label-main">
        <slot name="label">{{ label }}</slot>
      </div>
      <p v-if="description" class="cfg-row-desc">{{ description }}</p>
    </div>
    <div class="cfg-row-control" :class="{ 'cfg-row-control-wide': wide }">
      <slot />
    </div>
  </div>
</template>

<script setup lang="ts">
/** One config row: label + description on the left, control on the right. */
withDefaults(
  defineProps<{
    label?: string;
    description?: string;
    disabled?: boolean;
    wide?: boolean;
  }>(),
  { label: "", description: "", disabled: false, wide: false },
);
</script>

<style scoped>
.cfg-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 6px;
  min-width: 0;
}

@media (min-width: 720px) {
  .cfg-row {
    grid-template-columns: minmax(180px, 280px) minmax(0, 1fr);
    align-items: start;
    gap: 16px;
  }
}

.cfg-row-label {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.cfg-row-label-main {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--ak-ink-2);
  font-size: 13px;
  font-weight: 600;
  min-width: 0;
  overflow-wrap: anywhere;
}

.cfg-row-desc {
  color: var(--ak-muted);
  font-size: var(--ak-fs-xs);
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.cfg-row-control {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.cfg-row-control > :deep(*:not(button)) {
  flex: 1 1 auto;
  min-width: 0;
}

.cfg-row-control-wide {
  grid-column: 1 / -1;
}

.cfg-row-disabled {
  opacity: 0.7;
}
</style>
