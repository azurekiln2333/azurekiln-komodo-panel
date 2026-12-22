<script setup lang="ts">
/**
 * AzureKiln data table.
 *
 * A thin, typed wrapper around a plain `<table>`: sorting (client-side, or
 * server-side via `manualSort`), optional row selection, custom cell slots,
 * an empty state and a loading skeleton. Deliberately not a headless table
 * library — the panel renders at most a few hundred rows per page and the
 * dependency would dwarf the feature.
 *
 * Markup and styling come from `@azurekiln/webui`: `.ak-table-card` >
 * `.ak-table-scroll` > `table.ak-table`, with `.ak-sort-btn`, `.ak-checkbox`,
 * `.ak-skeleton` and `.ak-empty` for the internals.
 *
 * Sorting emits `update:sort` with the column key and direction; when
 * `manualSort` is false the rows are sorted locally so a plain array works
 * out of the box.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { ListOrdered } from "./ak-icons";

export interface DataTableColumn {
  /** Unique column key; also the slot name (`cell-<key>`). */
  key: string;
  /** Header text (already translated). */
  label: string;
  /** Sortable by clicking the header. */
  sortable?: boolean;
  /** Right-aligns and uses tabular numerals. */
  numeric?: boolean;
  /** Width hint, e.g. "140px" or "22%". */
  width?: string;
  /** Allow the cell to wrap instead of truncating. */
  wrap?: boolean;
  /** Hide on narrow viewports. */
  hideOnSmall?: boolean;
}

export interface DataTableSort {
  key: string;
  desc: boolean;
}

const props = withDefaults(
  defineProps<{
    columns: DataTableColumn[];
    rows: readonly Record<string, unknown>[];
    /** Stable row key; a function, or a field name to read off the row. */
    rowKey?:
      | ((row: Record<string, unknown>, index: number) => string | number)
      | string;
    /** Current sort (controlled by the parent). */
    sort?: DataTableSort | null;
    /** Sort on the server: emit the change instead of reordering locally. */
    manualSort?: boolean;
    loading?: boolean;
    /** Render checkboxes in the first column. */
    selectable?: boolean;
    /** Selected row keys (controlled). */
    selected?: ReadonlyArray<string | number>;
    emptyTitle?: string;
    emptyMessage?: string;
    /** Accessible caption / aria-label. */
    label?: string;
  }>(),
  {
    loading: false,
    selectable: false,
    manualSort: false,
    sort: null,
    selected: () => [],
  },
);

const emit = defineEmits<{
  (e: "update:sort", sort: DataTableSort | null): void;
  (e: "update:selected", keys: Array<string | number>): void;
  (e: "rowClick", row: Record<string, unknown>, index: number): void;
}>();

const { t } = useI18n();

function keyOf(row: Record<string, unknown>, index: number): string | number {
  const source = props.rowKey;
  if (typeof source === "function") return source(row, index);
  if (typeof source === "string" && source) {
    const value = row[source];
    if (typeof value === "string" || typeof value === "number") return value;
  }
  return index;
}

/** Local copy so sorting never mutates the caller's array. */
const sortedRows = computed(() => {
  if (!props.sort || props.manualSort) return [...props.rows];
  const { key, desc } = props.sort;
  return [...props.rows].sort((a, b) => {
    const av = a[key];
    const bv = b[key];
    if (av === bv) return 0;
    if (av == null) return desc ? 1 : -1;
    if (bv == null) return desc ? -1 : 1;
    if (typeof av === "number" && typeof bv === "number") {
      return desc ? bv - av : av - bv;
    }
    const cmp = String(av).localeCompare(String(bv), undefined, {
      numeric: true,
      sensitivity: "base",
    });
    return desc ? -cmp : cmp;
  });
});

function toggleSort(column: DataTableColumn) {
  if (!column.sortable) return;
  if (!props.sort || props.sort.key !== column.key) {
    emit("update:sort", { key: column.key, desc: false });
    return;
  }
  if (!props.sort.desc) {
    emit("update:sort", { key: column.key, desc: true });
    return;
  }
  emit("update:sort", null);
}

const selectedSet = computed(
  () => new Set<string | number>(props.selected ?? []),
);

const allSelected = computed(
  () =>
    sortedRows.value.length > 0 &&
    sortedRows.value.every((row, index) => selectedSet.value.has(keyOf(row, index))),
);

const someSelected = computed(
  () =>
    !allSelected.value &&
    sortedRows.value.some((row, index) => selectedSet.value.has(keyOf(row, index))),
);

function toggleAll() {
  if (allSelected.value) {
    emit("update:selected", []);
    return;
  }
  emit(
    "update:selected",
    sortedRows.value.map((row, index) => keyOf(row, index)),
  );
}

function toggleRow(row: Record<string, unknown>, index: number) {
  const key = keyOf(row, index);
  const next = new Set(selectedSet.value);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  emit("update:selected", [...next]);
}

function cellText(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  if (value == null) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}
</script>

<template>
  <div class="ak-stack-sm">
    <div class="ak-table-card">
      <div class="ak-table-scroll ak-scroll">
        <table class="ak-table" :aria-label="label">
          <thead>
            <tr>
              <th v-if="selectable" class="ak-table-check">
                <input
                  class="ak-checkbox"
                  type="checkbox"
                  :checked="allSelected"
                  :indeterminate="someSelected"
                  :aria-label="t('common.selectAll')"
                  @change="toggleAll"
                />
              </th>
              <th
                v-for="column in columns"
                :key="column.key"
                :style="column.width ? { width: column.width } : undefined"
                :class="{
                  'is-sortable': column.sortable,
                  'is-numeric': column.numeric,
                  'hide-on-small': column.hideOnSmall,
                }"
                :aria-sort="
                  sort?.key === column.key
                    ? sort.desc
                      ? 'descending'
                      : 'ascending'
                    : column.sortable
                      ? 'none'
                      : undefined
                "
              >
                <button
                  v-if="column.sortable"
                  type="button"
                  class="ak-sort-btn"
                  @click="toggleSort(column)"
                >
                  <span>{{ column.label }}</span>
                  <span class="ak-sort-arrow" aria-hidden="true" />
                </button>
                <span v-else>{{ column.label }}</span>
              </th>
            </tr>
          </thead>

          <tbody v-if="loading && !sortedRows.length">
            <tr>
              <td :colspan="columns.length + (selectable ? 1 : 0)">
                <div
                  class="ak-skeleton"
                  role="status"
                  :aria-label="t('common.loading')"
                >
                  <div class="ak-skeleton-line" />
                  <div class="ak-skeleton-line" />
                  <div class="ak-skeleton-line" />
                  <div class="ak-skeleton-line" />
                </div>
              </td>
            </tr>
          </tbody>

          <tbody v-else-if="sortedRows.length">
            <tr
              v-for="(row, index) in sortedRows"
              :key="keyOf(row, index)"
              :class="{ 'is-selected': selectedSet.has(keyOf(row, index)) }"
              @click="emit('rowClick', row, index)"
            >
              <td v-if="selectable" class="ak-table-check" @click.stop>
                <input
                  class="ak-checkbox"
                  type="checkbox"
                  :checked="selectedSet.has(keyOf(row, index))"
                  :aria-label="t('common.selectRow')"
                  @change="toggleRow(row, index)"
                />
              </td>
              <td
                v-for="column in columns"
                :key="column.key"
                :class="{
                  'is-numeric': column.numeric,
                  'is-wrap': column.wrap,
                  'hide-on-small': column.hideOnSmall,
                }"
              >
                <slot
                  :name="`cell-${column.key}`"
                  :row="row"
                  :value="row[column.key]"
                  :index="index"
                >
                  {{ cellText(row, column.key) }}
                </slot>
              </td>
            </tr>
          </tbody>

          <tbody v-else>
            <tr>
              <td :colspan="columns.length + (selectable ? 1 : 0)">
                <div class="ak-empty">
                  <ListOrdered :size="20" aria-hidden="true" />
                  <strong>{{ emptyTitle ?? t("common.noResults") }}</strong>
                  <span v-if="emptyMessage">{{ emptyMessage }}</span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="$slots.footer || loading" class="ak-pager">
      <slot name="footer" />
      <span v-if="loading" class="ak-small ak-muted">{{ t("common.loading") }}</span>
    </div>
  </div>
</template>

<style scoped>
.ak-table-check {
  width: 42px;
}

/* Sortable headers and wrapped cells keep their shape when the column is
 * squeezed by a wide table. */
.ak-table th.is-sortable {
  white-space: nowrap;
}

.ak-table td.is-wrap {
  white-space: normal;
  overflow-wrap: anywhere;
}

.hide-on-small {
  display: none;
}

@media (min-width: 900px) {
  .hide-on-small {
    display: table-cell;
  }
}
</style>
