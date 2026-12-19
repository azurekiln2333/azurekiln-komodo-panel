<script setup lang="ts" generic="T extends Record<string, any>">
/**
 * AzureKiln styled table for the Swarm / Deployment resource views.
 *
 * Owned by this slice so all Swarm and Deployment lists share one sorting,
 * search, selection and empty-state behaviour, and so the views do not depend
 * on props beyond the documented `@/ui` surface. Rows are keyed by `rowKey`;
 * each column can override its cell through the `#cell-<key>` slot.
 */
import { computed, ref, watch } from "vue";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-vue-next";

export interface SwarmTableColumn<Row> {
  key: string;
  header: string;
  /** Sortable columns compare `sortValue` (defaults to `row[key]`). */
  sortable?: boolean;
  sortValue?: (row: Row) => string | number;
  /** Optional fixed width, e.g. "160px". */
  width?: string;
  align?: "left" | "right" | "center";
}

const props = withDefaults(
  defineProps<{
    columns: SwarmTableColumn<T>[];
    rows: T[];
    rowKey: (row: T) => string;
    /** Stable key for persisted column sort (unused visually, kept for parity). */
    tableKey?: string;
    selectable?: boolean;
    selection?: string[];
    emptyText?: string;
    /** Disable the internal header sort (server-side sorting). */
    manualSort?: boolean;
  }>(),
  {
    tableKey: undefined,
    selectable: false,
    selection: () => [],
    emptyText: "",
    manualSort: false,
  },
);

const emit = defineEmits<{
  "update:selection": [keys: string[]];
  "server-sort": [sort: { sortBy?: string; sortDesc?: boolean }];
}>();

const sortKey = ref<string | undefined>(undefined);
const sortDesc = ref(false);

function toggleSort(column: SwarmTableColumn<T>) {
  if (!column.sortable || props.manualSort) return;
  if (sortKey.value === column.key) {
    // Ascending -> descending -> unsorted.
    if (sortDesc.value) {
      sortKey.value = undefined;
      sortDesc.value = false;
    } else {
      sortDesc.value = true;
    }
  } else {
    sortKey.value = column.key;
    sortDesc.value = false;
  }
  emit("server-sort", { sortBy: sortKey.value, sortDesc: sortDesc.value });
}

const sorted = computed<T[]>(() => {
  const key = sortKey.value;
  if (!key) return props.rows;
  const column = props.columns.find((candidate) => candidate.key === key);
  if (!column) return props.rows;
  const valueOf =
    column.sortValue ?? ((row: T) => (row as Record<string, unknown>)[column.key] as never);
  return [...props.rows].sort((a, b) => {
    const av = valueOf(a);
    const bv = valueOf(b);
    let result: number;
    if (typeof av === "number" && typeof bv === "number") {
      result = av - bv;
    } else {
      result = String(av ?? "").localeCompare(String(bv ?? ""), undefined, {
        numeric: true,
        sensitivity: "base",
      });
    }
    return sortDesc.value ? -result : result;
  });
});

/* ---------- selection ---------- */

const selectedSet = computed(() => new Set(props.selection));
const allKeys = computed(() => props.rows.map((row) => props.rowKey(row)));
const allSelected = computed(
  () => allKeys.value.length > 0 && allKeys.value.every((key) => selectedSet.value.has(key)),
);
const someSelected = computed(
  () => allKeys.value.some((key) => selectedSet.value.has(key)) && !allSelected.value,
);

function toggleRow(key: string) {
  const next = new Set(props.selection);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  emit("update:selection", [...next]);
}

function toggleAll() {
  emit("update:selection", allSelected.value ? [] : [...allKeys.value]);
}

// Drop selections whose rows left the table (e.g. after a refresh).
watch(
  () => props.rows,
  () => {
    if (!props.selection.length) return;
    const present = new Set(allKeys.value);
    const kept = props.selection.filter((key) => present.has(key));
    if (kept.length !== props.selection.length) emit("update:selection", kept);
  },
);
</script>

<template>
  <div class="swarm-table__scroll">
    <table class="swarm-table">
      <thead>
        <tr>
          <th v-if="selectable" class="swarm-table__check">
            <input
              type="checkbox"
              :checked="allSelected"
              :indeterminate="someSelected"
              @change="toggleAll"
            />
          </th>
          <th
            v-for="column in columns"
            :key="column.key"
            :style="{ width: column.width, textAlign: column.align ?? 'left' }"
          >
            <button
              v-if="column.sortable"
              type="button"
              class="swarm-table__sort"
              :class="{ 'is-active': sortKey === column.key }"
              @click="toggleSort(column)"
            >
              {{ column.header }}
              <ArrowUp v-if="sortKey === column.key && !sortDesc" :size="13" />
              <ArrowDown v-else-if="sortKey === column.key && sortDesc" :size="13" />
              <ChevronsUpDown v-else :size="13" class="swarm-table__sort-idle" />
            </button>
            <span v-else>{{ column.header }}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in sorted" :key="rowKey(row)">
          <td v-if="selectable" class="swarm-table__check">
            <input
              type="checkbox"
              :checked="selectedSet.has(rowKey(row))"
              @change="toggleRow(rowKey(row))"
            />
          </td>
          <td
            v-for="column in columns"
            :key="column.key"
            :style="{ textAlign: column.align ?? 'left' }"
          >
            <slot :name="`cell-${column.key}`" :row="row" :value="(row as any)[column.key]">
              {{ (row as any)[column.key] ?? "" }}
            </slot>
          </td>
        </tr>
        <tr v-if="!sorted.length">
          <td class="swarm-table__empty" :colspan="columns.length + (selectable ? 1 : 0)">
            {{ emptyText }}
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.swarm-table__scroll {
  width: 100%;
  overflow-x: auto;
  border: 1px solid var(--border);
  border-radius: var(--radius-12, 12px);
  background: var(--panel);
}

.swarm-table {
  width: 100%;
  min-width: 640px;
  border-collapse: collapse;
  font-size: 0.88rem;
}

.swarm-table thead th {
  position: sticky;
  top: 0;
  z-index: 1;
  padding: 9px 12px;
  font-size: 0.76rem;
  font-weight: 600;
  letter-spacing: 0.02em;
  text-transform: uppercase;
  color: var(--muted);
  text-align: left;
  white-space: nowrap;
  background: var(--panel-2);
  border-bottom: 1px solid var(--border);
}

.swarm-table tbody td {
  padding: 9px 12px;
  color: var(--text-2);
  border-bottom: 1px solid var(--border);
  vertical-align: middle;
}

.swarm-table tbody tr:last-child td {
  border-bottom: none;
}

.swarm-table tbody tr:hover td {
  background: var(--hover);
}

.swarm-table__check {
  width: 36px;
  padding-right: 0 !important;
}

.swarm-table__check input {
  cursor: pointer;
  accent-color: var(--accent);
}

.swarm-table__sort {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  font: inherit;
  font-weight: 600;
  letter-spacing: inherit;
  text-transform: inherit;
  color: inherit;
  background: none;
  border: none;
  cursor: pointer;
}

.swarm-table__sort.is-active {
  color: var(--accent);
}

.swarm-table__sort-idle {
  opacity: 0.35;
}

.swarm-table__empty {
  padding: 28px 12px !important;
  color: var(--muted);
  text-align: center;
}
</style>
