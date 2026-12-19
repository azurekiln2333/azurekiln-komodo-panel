<script setup lang="ts">
/**
 * The Server's process table.
 *
 * `ListSystemProcesses` reads from a Core-side in-memory cache that Periphery
 * refreshes periodically, so the table is cheap to poll. It is gated on
 * `enabled`: an unreachable Server, or one whose system and periphery
 * information has not loaded yet, has no process list to show.
 *
 * Sorted by CPU descending by default — the reason to open this table is
 * almost always "what is eating the box".
 */
import { computed } from "vue";
import { useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { DataTable, SectionCard, type DataTableColumn } from "@/ui";

const props = defineProps<{
  id: string;
  enabled: boolean;
}>();

const { t } = useI18n();

const { data, isPending } = useRead(
  "ListSystemProcesses",
  () => ({ server: props.id }),
  { enabled: () => props.enabled, refetchInterval: 10_000 },
);

const columns = computed<DataTableColumn[]>(() => [
  { key: "pid", label: "PID", numeric: true, width: "80px" },
  { key: "name", label: t("common.name"), wrap: true },
  { key: "cpu", label: t("stats.cpu"), numeric: true, sortable: true },
  { key: "mem", label: t("stats.memory"), numeric: true, sortable: true },
  { key: "read", label: t("stats.networkIn"), numeric: true, hideOnSmall: true },
  { key: "write", label: t("stats.networkOut"), numeric: true, hideOnSmall: true },
]);

type Row = Record<string, unknown> & { pid: number; name: string };

const rows = computed<Row[]>(() => {
  const processes = data.value ?? [];
  return [...processes]
    .sort((a, b) => b.cpu_perc - a.cpu_perc)
    .map((process) => ({
      pid: process.pid,
      name: process.name,
      cpu: `${process.cpu_perc.toFixed(1)}%`,
      mem: `${process.mem_mb.toFixed(1)} MB`,
      read: `${process.disk_read_kb.toFixed(0)} KB/s`,
      write: `${process.disk_write_kb.toFixed(0)} KB/s`,
      detail: process.exe ?? process.cmd.join(" "),
    }));
});
</script>

<template>
  <SectionCard :title="t('resources.tabProcesses')">
    <DataTable
      :columns="columns"
      :rows="rows"
      :row-key="(row) => Number(row.pid)"
      :loading="isPending"
      :empty-title="t('resources.tabProcesses')"
      :empty-message="t('common.emptyHint')"
    >
      <template #cell-name="{ row }">
        <span :title="String(row.detail ?? '')">{{ row.name }}</span>
      </template>
    </DataTable>
  </SectionCard>
</template>
