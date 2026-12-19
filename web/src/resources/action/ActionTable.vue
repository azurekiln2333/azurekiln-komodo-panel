<template>
  <DataTable
    class="action-table"
    :columns="columns"
    :rows="rowsForTable"
    :row-key="rowKey"
    :sort="sort"
    :manual-sort="!!onServerSort"
    :loading="loading"
    :empty-title="t('resources.common.empty')"
    :label="t('resources.types.Action')"
    @update:sort="onSort"
  >
    <template #cell-name="{ row }">
      <ResourceLink type="Action" :id="rowOf(row).id" />
    </template>
    <template #cell-state="{ row }">
      <ActionState :id="rowOf(row).id" />
    </template>
    <template #cell-schedule="{ row }">
      <span v-if="rowOf(row).info?.next_scheduled_run" class="mono">
        {{ fmtNextRun(rowOf(row).info.next_scheduled_run) }}
      </span>
      <span v-else class="muted">{{ t("resources.common.notScheduled") }}</span>
      <ScheduleErrorBadge :error="rowOf(row).info?.schedule_error" />
    </template>
    <template #cell-lastRun="{ row }">
      <span v-if="rowOf(row).info?.last_run_at" class="mono">
        {{ fmtNextRun(rowOf(row).info.last_run_at) }}
      </span>
      <span v-else class="muted">{{ t("resources.action.neverRun") }}</span>
    </template>
    <template #cell-tags="{ row }">
      <ResourceTags type="Action" :id="rowOf(row).id" :tags="rowOf(row).tags ?? []" />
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
import ActionState from "./ActionState.vue";
import { fmtNextRun, useResourceT } from "./resource-kit";

/**
 * The Actions list table: name, state, schedule, next / last run, tags.
 * Sort keys match `SORT_KEYS.Action` (Name, State, NextRun).
 */
const props = withDefaults(
  defineProps<{
    resources: Types.ActionListItem[];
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
  { key: "schedule", label: t("resources.common.schedule") },
  { key: "lastRun", label: t("resources.common.nextRun") },
  { key: "tags", label: t("resources.common.tags") },
]);

interface TableRow {
  id: string;
  name: string;
  state: string;
  schedule: number;
  lastRun: number;
  tags: string[];
  raw: Types.ActionListItem;
  [key: string]: unknown;
}

const rowsForTable = computed<TableRow[]>(() =>
  props.resources.map((resource) => ({
    id: resource.id,
    name: resource.name,
    state: resource.info?.state ?? "",
    schedule: resource.info?.next_scheduled_run ?? 0,
    lastRun: resource.info?.last_run_at ?? 0,
    tags: resource.tags ?? [],
    raw: resource,
  })),
);

function rowOf(row: unknown): Types.ActionListItem {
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
