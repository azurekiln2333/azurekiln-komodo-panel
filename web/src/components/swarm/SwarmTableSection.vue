<script setup lang="ts" generic="T extends Record<string, any>">
/**
 * A titled, searchable, selectable Swarm table section.
 *
 * Composes the owned `SwarmTable` with a header (title, count, actions) and a
 * bound search field, so every Swarm list view is one declaration. Keeps all
 * Swarm tables visually identical and avoids duplicating the sort/selection
 * plumbing in each view.
 */
import { SearchInput } from "@/ui";
import SwarmTable, { type SwarmTableColumn } from "@/components/swarm/SwarmTable.vue";

withDefaults(
  defineProps<{
    title: string;
    count?: number;
    columns: SwarmTableColumn<T>[];
    rows: T[];
    rowKey: (row: T) => string;
    search?: string;
    showSearch?: boolean;
    searchPlaceholder?: string;
    selectable?: boolean;
    selection?: string[];
    emptyText?: string;
    loading?: boolean;
    manualSort?: boolean;
  }>(),
  {
    count: undefined,
    search: "",
    showSearch: true,
    searchPlaceholder: undefined,
    selectable: false,
    selection: () => [],
    emptyText: "",
    loading: false,
    manualSort: false,
  },
);

const emit = defineEmits<{
  "update:search": [value: string];
  "update:selection": [keys: string[]];
  "server-sort": [sort: { sortBy?: string; sortDesc?: boolean }];
}>();
</script>

<template>
  <section class="swsec">
    <header class="swsec__head">
      <div class="swsec__title">
        <slot name="icon" />
        <h3>{{ title }}</h3>
        <span v-if="count !== undefined" class="swsec__count">{{ count }}</span>
      </div>
      <div class="swsec__actions">
        <SearchInput
          v-if="showSearch"
          :model-value="search"
          :placeholder="searchPlaceholder ?? title"
          @update:model-value="emit('update:search', $event)"
        />
        <slot name="actions" />
      </div>
    </header>

    <p v-if="loading" class="swsec__loading">…</p>
    <SwarmTable
      v-else
      :columns="columns"
      :rows="rows"
      :row-key="rowKey"
      :selectable="selectable"
      :selection="selection"
      :empty-text="emptyText"
      :manual-sort="manualSort"
      @update:selection="emit('update:selection', $event)"
      @server-sort="emit('server-sort', $event)"
    >
      <template v-for="(_, name) in $slots" #[name]="slotProps">
        <slot :name="name" v-bind="slotProps ?? {}" />
      </template>
    </SwarmTable>
  </section>
</template>

<style scoped>
.swsec {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.swsec__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.swsec__title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.swsec__title h3 {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 650;
  color: var(--text);
}

.swsec__count {
  min-width: 22px;
  padding: 0 7px;
  font-size: 0.74rem;
  font-weight: 600;
  line-height: 18px;
  text-align: center;
  color: var(--accent-text);
  background: var(--accent-weak);
  border-radius: 999px;
}

.swsec__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.swsec__loading {
  margin: 0;
  padding: 20px;
  color: var(--muted);
  font-size: 0.9rem;
}
</style>
