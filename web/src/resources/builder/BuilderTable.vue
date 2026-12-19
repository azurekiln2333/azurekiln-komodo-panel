/**
 * Builder list table: name, provider (`builder_type`), instance type, tags.
 */
<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { DataTable, type DataTableColumn, type DataTableSort } from "@/ui";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import TagBadge from "@/components/common/TagBadge.vue";
import BuilderInstanceType from "./BuilderInstanceType.vue";
import { Types } from "@/api/komodo-client";

const props = withDefaults(
  defineProps<{
    resources: Types.BuilderListItem[];
    onServerSort?: (sort: { sort_by?: string; sort_desc?: boolean }) => void;
    sort?: DataTableSort | null;
    selected?: string[];
  }>(),
  { selected: () => [] },
);
const emit = defineEmits<{
  "update:selected": [string[]];
  "update:sort": [DataTableSort | null];
}>();

const { t } = useI18n();

const columns = computed<DataTableColumn[]>(() => [
  { key: "name", label: t("Name"), sortable: true },
  { key: "provider", label: t("Provider"), sortable: true },
  { key: "instance_type", label: t("Instance Type"), sortable: false },
  { key: "tags", label: t("Tags"), sortable: false },
]);

/** Flat rows for DataTable, carrying the original item under `raw`. */
interface TableRow {
  id: string;
  name: string;
  provider: string;
  instance_type: string;
  tags: string[];
  raw: Types.BuilderListItem;
}

const tableRows = computed<TableRow[]>(() =>
  props.resources.map((resource) => ({
    id: resource.id,
    name: resource.name,
    provider: resource.info?.builder_type ?? "",
    instance_type: resource.info?.instance_type ?? "",
    tags: resource.tags ?? [],
    raw: resource,
  })),
);

/** Recover the strongly typed builder item from a DataTable slot row. */
function rowOf(row: unknown): Types.BuilderListItem {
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
    selectable
    :selected="selected"
    @update:sort="onSort"
    @update:selected="onSelect"
  >
    <template #cell-name="{ row }">
      <ResourceLink type="Builder" :id="rowOf(row).id" />
    </template>
    <template #cell-provider="{ row }">
      <span class="builder-provider">{{ rowOf(row).info?.builder_type }}</span>
    </template>
    <template #cell-instance_type="{ row }">
      <BuilderInstanceType :id="rowOf(row).id" />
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
