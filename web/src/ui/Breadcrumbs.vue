<script setup lang="ts">
/**
 * Breadcrumb trail. The last crumb is plain text (never a link to itself) and
 * carries `aria-current="page"`.
 */
export interface Crumb {
  label: string;
  /** Omit on the final crumb. */
  to?: string;
}

defineProps<{ crumbs: Crumb[] }>();
</script>

<template>
  <nav class="ak-breadcrumbs" aria-label="Breadcrumb">
    <template v-for="(crumb, index) in crumbs" :key="`${crumb.label}-${index}`">
      <span v-if="index > 0" class="ak-breadcrumbs-sep" aria-hidden="true">/</span>
      <RouterLink v-if="crumb.to && index < crumbs.length - 1" :to="crumb.to">
        {{ crumb.label }}
      </RouterLink>
      <span
        v-else
        :class="{ 'ak-breadcrumbs-current': index === crumbs.length - 1 }"
        :aria-current="index === crumbs.length - 1 ? 'page' : undefined"
      >
        {{ crumb.label }}
      </span>
    </template>
  </nav>
</template>
