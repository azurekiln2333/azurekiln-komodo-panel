<template>
  <DataTable
    class="build-table"
    :columns="columns"
    :rows="rowsForTable"
    :row-key="rowKey"
    :sort="sort"
    :manual-sort="!!onServerSort"
    :loading="loading"
    :empty-title="t('resources.common.empty')"
    :label="t('resources.types.Build')"
    @update:sort="onSort"
  >
    <template #cell-name="{ row }">
      <ResourceLink type="Build" :id="rowOf(row).id" />
    </template>
    <template #cell-source="{ row }">
      <FileSource :info="rowOf(row).info" />
    </template>
    <template #cell-version="{ row }">
      <span class="ak-mono">{{ fmtVersion(rowOf(row).info.version) }}</span>
    </template>
    <template #cell-state="{ row }">
      <BuildState :id="rowOf(row).id" />
    </template>
    <template #cell-tags="{ row }">
      <ResourceTags type="Build" :id="rowOf(row).id" :tags="rowOf(row).tags ?? []" />
    </template>
  </DataTable>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { Types } from "@/api/komodo-client";
import { DataTable, type DataTableColumn, type DataTableSort } from "@/ui";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import ResourceTags from "@/resources/shared/ResourceTags.vue";
import FileSource from "@/components/common/FileSource.vue";
import BuildState from "./BuildState.vue";
import { useResourceT } from "./use-resource-t";
import { fmtVersion } from "./resource-kit";

/**
 * The Builds list table: name, source, version, state, tags. Columns and
 * sort keys match the official Komodo BuildTable (`SORT_KEYS.Build`).
 */
const props = withDefaults(
  defineProps<{
    resources: Types.BuildListItem[];
    onServerSort?: (sort: { sort_by?: string; sort_desc?: boolean }) => void;
    sort?: DataTableSort | null;
    loading?: boolean;
  }>(),
  { loading: false },
);
const emit = defineEmits<{
  "update:sort": [sort: DataTableSort | null];
}>();

const t = useResourceT();

const columns = computed<DataTableColumn[]>(() => [
  { key: "name", label: t("resources.common.name"), sortable: true },
  { key: "source", label: t("resources.build.table.source"), sortable: true },
  { key: "version", label: t("resources.build.table.version"), numeric: true },
  { key: "state", label: t("resources.common.state"), sortable: true },
  { key: "tags", label: t("resources.common.tags") },
]);

interface TableRow {
  id: string;
  name: string;
  source: string;
  version: string;
  state: string;
  tags: string[];
  raw: Types.BuildListItem;
  [key: string]: unknown;
}

/**
 * The source kind of a Build, derived from the list item info the same way
 * `getBuildMode` derives it from a config.
 */
function buildSource(info: Types.BuildListItemInfo | undefined): string {
  if (!info) return "";
  if (info.files_on_host) return "host";
  if (info.repo || info.linked_repo) return "git";
  if (info.dockerfile_contents) return "ui";
  return "";
}

const rowsForTable = computed<TableRow[]>(() =>
  props.resources.map((resource) => ({
    id: resource.id,
    name: resource.name,
    source: buildSource(resource.info),
    version: fmtVersion(resource.info.version),
    state: resource.info?.state ?? "",
    tags: resource.tags ?? [],
    raw: resource,
  })),
);

function rowOf(row: unknown): Types.BuildListItem {
  return (row as unknown as TableRow).raw;
}

function rowKey(row: Record<string, unknown>): string | number {
  return (row as unknown as TableRow).id;
}

function onSort(next: DataTableSort | null) {
  emit("update:sort", next);
  if (!props.onServerSort) return;
  if (!next) {
    props.onServerSort({});
    return;
  }
  props.onServerSort({ sort_by: next.key, sort_desc: next.desc });
}
</script>

<style scoped>
.build-table {
  min-width: 0;
}
</style>
