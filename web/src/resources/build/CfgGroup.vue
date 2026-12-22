<template>
  <section class="cfg-group" :class="{ 'cfg-group-bordered': withBorder }">
    <header v-if="!labelHidden" class="cfg-group-head">
      <div class="cfg-group-titles">
        <h3 class="cfg-group-label">{{ label }}</h3>
        <p v-if="description" class="cfg-group-desc">{{ description }}</p>
      </div>
      <div class="cfg-group-actions"><slot name="actions" /></div>
    </header>
    <div v-if="!hidden" class="cfg-group-body">
      <slot />
    </div>
  </section>
</template>

<script setup lang="ts">
/** One labeled group of config rows. Mirrors mogh_ui's `Config.Section`. */
withDefaults(
  defineProps<{
    label?: string;
    description?: string;
    labelHidden?: boolean;
    hidden?: boolean;
    withBorder?: boolean;
  }>(),
  {
    label: "",
    description: "",
    labelHidden: false,
    hidden: false,
    withBorder: false,
  },
);
</script>

<style scoped>
.cfg-group {
  display: grid;
  gap: 12px;
  min-width: 0;
}

.cfg-group-bordered {
  padding: 14px 16px;
  border: 1px solid var(--ak-border);
  border-radius: var(--ak-radius-md);
  background: var(--ak-surface-2);
}

.cfg-group-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.cfg-group-titles {
  display: grid;
  gap: 4px;
  flex: 1 1 200px;
  min-width: 0;
}

.cfg-group-label {
  color: var(--ak-ink);
  font-size: 13px;
  font-weight: 650;
}

.cfg-group-desc {
  color: var(--ak-muted);
  font-size: var(--ak-fs-xs);
  line-height: 1.55;
}

.cfg-group-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-left: auto;
}

.cfg-group-body {
  display: grid;
  gap: 12px;
  min-width: 0;
}
</style>
