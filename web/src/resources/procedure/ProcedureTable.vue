<template>
  <DataTable
    class="procedure-table"
    :columns="columns"
    :rows="rowsForTable"
    :row-key="rowKey"
    :sort="sort"
    :manual-sort="!!onServerSort"
    :loading="loading"
    :empty-title="t('resources.common.empty')"
    :label="t('resources.types.Procedure')"
    @update:sort="onSort"
  >
    <template #cell-name="{ row }">
      <ResourceLink type="Procedure" :id="rowOf(row).id" />
    </template>
    <template #cell-state="{ row }">
      <ProcedureState :id="rowOf(row).id" />
    </template>
    <template #cell-stages="{ value }">
      <span class="cell-numeric">{{ value ?? "" }}</span>
    </template>
    <template #cell-schedule="{ row }">
      <span v-if="rowOf(row).info?.next_scheduled_run" class="mono">
        {{ fmtNextRun(rowOf(row).info.next_scheduled_run) }}
      </span>
      <span v-else class="muted">{{ t("resources.common.notScheduled") }}</span>
      <ScheduleErrorBadge :error="rowOf(row).info?.schedule_error" />
    </template>
    <template #cell-tags="{ row }">
      <ResourceTags type="Procedure" :id="rowOf(row).id" :tags="rowOf(row).tags ?? []" />
    </template>
  </DataTable>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { Types } from "@/api/komodo-client";
import { DataTable, type DataTableColumn, type DataTableSort } from "@/ui";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import ResourceTags from "@/resources/shared/ResourceTags.vue";
import ScheduleErrorBadge from "@/components/common/ScheduleErrorBadge.vue";
import ProcedureState from "./ProcedureState.vue";
import { fmtNextRun } from "./procedure-lib";
import { useResourceT } from "./resource-kit";

/**
 * The Procedures list table: name, state, stage count, schedule, tags.
 * Sort keys match `SORT_KEYS.Procedure` (Name, State, NextRun).
 */
const props = withDefaults(
  defineProps<{
    resources: Types.ProcedureListItem[];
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
  { key: "state", label: t("resources.common.state"), sortable: true },
  { key: "stages", label: t("resources.procedure.stages"), numeric: true },
  { key: "schedule", label: t("resources.common.schedule") },
  { key: "tags", label: t("resources.common.tags") },
]);

interface TableRow {
  id: string;
  name: string;
  state: string;
  stages: string;
  schedule: number;
  tags: string[];
  raw: Types.ProcedureListItem;
  [key: string]: unknown;
}

function stageCount(count: number | undefined): string {
  const n = count ?? 0;
  return n === 1
    ? t("resources.procedure.stageCount", { count: n })
    : t("resources.procedure.stageCountPlural", { count: n });
}

const rowsForTable = computed<TableRow[]>(() =>
  props.resources.map((resource) => ({
    id: resource.id,
    name: resource.name,
    state: resource.info?.state ?? "",
    stages: stageCount(resource.info?.stages),
    schedule: resource.info?.next_scheduled_run ?? 0,
    tags: resource.tags ?? [],
    raw: resource,
  })),
);

function rowOf(row: unknown): Types.ProcedureListItem {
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
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, monospace);
  font-size: 0.86em;
}
.muted {
  color: var(--muted);
}
</style>
