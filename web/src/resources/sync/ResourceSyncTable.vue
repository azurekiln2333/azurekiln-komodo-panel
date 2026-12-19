/** Resource Sync list table: name, source, branch, state, tags. */
<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { DataTable, type DataTableColumn, type DataTableSort } from "@/ui";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import TagBadge from "@/components/common/TagBadge.vue";
import FileSource from "@/components/common/FileSource.vue";
import ResourceSyncState from "./ResourceSyncState.vue";
import { Types } from "@/api/komodo-client";

const props = withDefaults(
  defineProps<{
    resources: Types.ResourceSyncListItem[];
    /** When provided, sorting is handled server side. */
    onServerSort?: (sort: { sort_by?: string; sort_desc?: boolean }) => void;
    sort?: DataTableSort | null;
    selectable?: boolean;
    selected?: string[];
  }>(),
  { selectable: false, selected: () => [] },
);

const emit = defineEmits<{
  "update:sort": [DataTableSort | null];
  "update:selected": [string[]];
}>();

const { t } = useI18n();

const columns = computed<DataTableColumn[]>(() => [
  { key: "name", label: t("Name"), sortable: true },
  { key: "source", label: t("Source"), sortable: false },
  { key: "branch", label: t("Branch"), sortable: true },
  { key: "state", label: t("State"), sortable: true },
  { key: "tags", label: t("Tags"), sortable: false },
]);

/** Flat rows for DataTable, carrying the original item under `raw`. */
interface TableRow {
  id: string;
  name: string;
  source: string;
  branch: string;
  state: Types.ResourceSyncState;
  tags: string[];
  raw: Types.ResourceSyncListItem;
}

const tableRows = computed<TableRow[]>(() =>
  props.resources.map((resource) => ({
    id: resource.id,
    name: resource.name,
    source: resource.info.files_on_host
      ? "host"
      : resource.info.repo || resource.info.linked_repo || "",
    branch: resource.info.branch,
    state: resource.info.state,
    tags: resource.tags ?? [],
    raw: resource,
  })),
);

/** Recover the strongly typed sync item from a DataTable slot row. */
function rowOf(row: unknown): Types.ResourceSyncListItem {
  return (row as unknown as TableRow).raw;
}

function rowKey(row: Record<string, unknown>): string | number {
  return (row as unknown as TableRow).id;
}

/** The DataTable `sort.key` -> Core `sort_by` field (`ResourceSyncSortBy`). */
function coreSortBy(key: string): string {
  switch (key) {
    case "name":
      return "Name";
    case "branch":
      return "Branch";
    case "state":
      return "State";
    default:
      return key;
  }
}

function onSort(next: DataTableSort | null) {
  emit("update:sort", next);
  if (!props.onServerSort) return;
  if (!next) {
    props.onServerSort({});
    return;
  }
  props.onServerSort({ sort_by: coreSortBy(next.key), sort_desc: next.desc });
}

function onSelect(keys: Array<string | number>) {
  emit("update:selected", keys.map(String));
}
</script>

<template>
  <DataTable
    :columns="columns"
    :rows="tableRows as unknown as Record<string, unknown>[]"
    :row-key="rowKey"
    :sort="sort"
    :manual-sort="!!onServerSort"
    :selectable="!!onServerSort"
    :selected="selected"
    @update:sort="onSort"
    @update:selected="onSelect"
  >
    <template #cell-name="{ row }">
      <ResourceLink type="ResourceSync" :id="rowOf(row).id" />
    </template>
    <template #cell-source="{ row }">
      <FileSource :info="rowOf(row).info" />
    </template>
    <template #cell-branch="{ row }">
      {{ rowOf(row).info.branch || "—" }}
    </template>
    <template #cell-state="{ row }">
      <ResourceSyncState :id="rowOf(row).id" />
    </template>
    <template #cell-tags="{ row }">
      <span class="row-tags">
        <TagBadge
          v-for="tag in rowOf(row).tags ?? []"
          :key="tag"
          :name="tag"
        />
      </span>
    </template>
  </DataTable>
</template>
