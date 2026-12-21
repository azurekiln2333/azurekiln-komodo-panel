<script setup lang="ts">
/**
 * Entity page scaffold: `EntityHeader` above a two-column body (main content +
 * optional sticky aside), plus a not-found branch.
 *
 * Komodo's resource pages all share this shape, so the grid lives here instead
 * of in ~20 page components.
 */
withDefaults(
  defineProps<{
    /** Render the not-found state instead of children. */
    notFound?: boolean;
    /** Loading skeleton instead of children. */
    loading?: boolean;
    /** Show the sticky aside column on wide viewports. */
    hasAside?: boolean;
  }>(),
  { notFound: false, loading: false, hasAside: false },
);
</script>

<template>
  <div v-if="notFound" class="ak-empty">
    <slot name="notFound" />
  </div>

  <div v-else class="entity-page ak-stack" :class="{ 'has-aside': hasAside }">
    <slot name="header" />
    <slot name="tabs" />

    <div v-if="loading" class="entity-loading" role="status">
      <div class="ak-skeleton ak-skeleton-line" />
      <div class="ak-skeleton ak-skeleton-line" />
      <div class="ak-skeleton ak-skeleton-line" />
    </div>

    <div v-else class="entity-body">
      <div class="entity-main">
        <slot />
      </div>
      <aside v-if="$slots.aside" class="entity-aside">
        <slot name="aside" />
      </aside>
    </div>
  </div>
</template>

<style scoped>
.entity-page {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: 16px;
  min-width: 0;
}

.entity-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: start;
  gap: 16px;
  min-width: 0;
}

.entity-main {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: 16px;
  min-width: 0;
}

.entity-aside {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: 16px;
  min-width: 0;
}

.entity-loading {
  display: grid;
  gap: 8px;
  padding: 4px 0;
}

@media (min-width: 1200px) {
  .entity-page.has-aside .entity-body {
    grid-template-columns: minmax(0, 1fr) 340px;
  }

  .entity-page.has-aside .entity-aside {
    position: sticky;
    top: 0;
  }
}
</style>
