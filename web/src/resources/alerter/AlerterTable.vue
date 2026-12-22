/**
 * Alerter list table: name, endpoint type, enabled status, tags.
 */
<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { DataTable, Pill, StatusBadge, type DataTableColumn, type DataTableSort } from "@/ui";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import TagBadge from "@/components/common/TagBadge.vue";
import { Types } from "@/api/komodo-client";

const props = withDefaults(
  defineProps<{
    resources: Types.AlerterListItem[];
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
  { key: "endpoint_type", label: t("Type"), sortable: true },
  { key: "enabled", label: t("Enabled"), sortable: true },
  { key: "tags", label: t("Tags"), sortable: false },
]);

/** Flat rows for DataTable, carrying the original item under `raw`. */
interface TableRow {
  id: string;
  name: string;
  endpoint_type: string;
  enabled: boolean;
  tags: string[];
  raw: Types.AlerterListItem;
}

const tableRows = computed<TableRow[]>(() =>
  props.resources.map((resource) => ({
    id: resource.id,
    name: resource.name,
    endpoint_type: resource.info?.endpoint_type ?? "",
    enabled: !!resource.info?.enabled,
    tags: resource.tags ?? [],
    raw: resource,
  })),
);

/** Recover the strongly typed alerter item from a DataTable slot row. */
function rowOf(row: unknown): Types.AlerterListItem {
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
      <ResourceLink type="Alerter" :id="rowOf(row).id" />
    </template>
    <template #cell-endpoint_type="{ row }">
      <Pill small>{{ rowOf(row).info?.endpoint_type }}</Pill>
    </template>
    <template #cell-enabled="{ row }">
      <StatusBadge
        :label="rowOf(row).info?.enabled ? t('Enabled') : t('Disabled')"
        :tone="rowOf(row).info?.enabled ? 'running' : 'error'"
      />
    </template>
    <template #cell-tags="{ row }">
      <span class="ak-chips">
        <TagBadge
          v-for="tag in rowOf(row).tags ?? []"
          :key="tag"
          :name="tag"
        />
      </span>
    </template>
  </DataTable>
</template>
