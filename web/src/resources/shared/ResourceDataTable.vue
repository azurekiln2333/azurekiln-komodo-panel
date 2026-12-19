<script lang="ts">
/**
 * The default component, also exported under its own name: the pages use
 * both `import X from` and `import { X } from`.
 */
export { default as ResourceDataTable } from "./ResourceDataTable.vue";
</script>

<script setup lang="ts" generic="T extends { name: string }">
/**
 * A resource list table: rows selectable for the batch executions (by name)
 * and sorted by Core. The single copy of the sort / select plumbing the
 * per-type tables share — they render their own cells through `cell-*` slots.
 *
 * Ported from `komodo-main/ui/src/resources/data-table.tsx`.
 */
import { computed } from "vue";
import DataTable from "@/ui/DataTable.vue";
import type { DataTableColumn, DataTableSort } from "@/ui/DataTable.vue";
import type { UsableResource } from "@/lib/targets";
import { useSelectedResources } from "./batch-state";
import { useI18n } from "@/i18n";

/** A sort of a resource list, sent to Core (`<Type>SortBy`). */
export interface ServerSort {
  sort_by?: string;
  sort_desc?: boolean;
}

const props = withDefaults(
  defineProps<{
    type: UsableResource;
    resources: T[];
    /** The columns to render (already translated). */
    columns: DataTableColumn[];
    /** Core's sort keys of the type: the columns with these ids. */
    sortKeys?: string[];
    /**
     * Sorted by Core: the table passes the sort up through `serverSort`,
     * and never sorts its rows itself.
     */
    onServerSort?: (sort: ServerSort) => void;
    /** The sort Core is running by (controlled). */
    sort?: DataTableSort | null;
    rowKey?: (row: T, index: number) => string | number;
    loading?: boolean;
    /** Render checkboxes for the batch executions (default: when sorted by Core). */
    selectable?: boolean;
    emptyTitle?: string;
    emptyMessage?: string;
  }>(),
  {},
);

const emit = defineEmits<{
  (e: "update:sort", sort: DataTableSort | null): void;
}>();

const { t } = useI18n();

/** Rows are selected by name: the batch requests take names. */
const [selected, setSelected] = useSelectedResources(props.type);

const manualSort = computed(() => !!props.onServerSort);
const isSelectable = computed(
  () => props.selectable ?? manualSort.value,
);

const tableSort = computed<DataTableSort | null>(() => props.sort ?? null);

/** `DataTable` renders rows as plain records; the generic is erased here. */
const rowsForTable = computed(
  () => props.resources as unknown as Record<string, unknown>[],
);

const keyOf = computed(
  () =>
    (props.rowKey ??
      ((row: T, index: number) => row.name ?? index)) as unknown as (
      row: Record<string, unknown>,
      index: number,
    ) => string | number,
);

function onSort(next: DataTableSort | null) {
  emit("update:sort", next);
  if (!props.onServerSort) return;
  if (!next || (props.sortKeys && !props.sortKeys.includes(next.key))) {
    props.onServerSort({});
    return;
  }
  props.onServerSort({ sort_by: next.key, sort_desc: next.desc });
}

function onSelected(keys: Array<string | number>) {
  setSelected(keys.map(String));
}
</script>

<template>
  <DataTable
    :columns="columns"
    :rows="rowsForTable"
    :row-key="keyOf"
    :sort="tableSort"
    :manual-sort="manualSort"
    :selectable="isSelectable"
    :selected="selected"
    :loading="loading"
    :empty-title="emptyTitle ?? t('common.empty')"
    :empty-message="emptyMessage"
    :label="t(`nav.${type}`)"
    @update:sort="onSort"
    @update:selected="onSelected"
  >
    <template
      v-for="column in columns"
      :key="column.key"
      #[`cell-${column.key}`]="{ row, value, index }"
    >
      <slot
        :name="`cell-${column.key}`"
        :row="row"
        :value="value"
        :index="index"
      />
    </template>
  </DataTable>
</template>
