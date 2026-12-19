<script setup lang="ts">
/**
 * Servers list table — Stats view.
 *
 * Inline CPU / RAM / Disk / Load / Net readouts pulled from the list item's
 * `info.stats`, so the table needs no per-row request. The bar tones come
 * from each Server's own alert thresholds (`useServerThresholds`), not a
 * global default: a Server tuned to warn at 60% must colour at 60%.
 */
import { computed } from "vue";
import { Types } from "@/api/komodo-client";
import { DataTable, type DataTableColumn, type DataTableSort } from "@/ui";
import { RouterLink } from "vue-router";
import { useI18n } from "@/i18n";
import { fmtBytes } from "@/lib/formatting";
import ServerVersion from "../ServerVersion.vue";
import ServerIcon from "../ServerIcon.vue";
import { serverThresholds } from "../hooks";
import { tr } from "../labels";

const props = withDefaults(
  defineProps<{
    resources: Types.ServerListItem[];
    onServerSort?: (sort: { sort_by?: string; sort_desc?: boolean }) => void;
    sort?: DataTableSort | null;
    disableSorting?: boolean;
  }>(),
  { disableSorting: false },
);

const emit = defineEmits<{ (e: "update:sort", sort: DataTableSort | null): void }>();

const { t } = useI18n();

const columns = computed<DataTableColumn[]>(() => [
  { key: "Name", label: t("common.name"), sortable: !props.disableSorting },
  { key: "Cpu", label: t("stats.cpu"), sortable: !!props.onServerSort },
  { key: "Memory", label: t("stats.memory"), sortable: !!props.onServerSort },
  { key: "Disk", label: t("stats.disk"), sortable: !!props.onServerSort },
  { key: "LoadAverage", label: t("stats.loadAverage"), sortable: !!props.onServerSort, hideOnSmall: true },
  { key: "Network", label: t("stats.network"), sortable: !!props.onServerSort, hideOnSmall: true },
  { key: "Version", label: tr("docker.version") },
]);

const rows = computed(() => props.resources as unknown as Record<string, unknown>[]);

function serverAt(row: Record<string, unknown>): Types.ServerListItem {
  return row as unknown as Types.ServerListItem;
}

function tone(percent: number | undefined, warning: number, critical: number) {
  if (percent === undefined) return "none" as const;
  if (percent >= critical) return "danger" as const;
  if (percent >= warning) return "warn" as const;
  return "ok" as const;
}

function pct(used: number | undefined, total: number | undefined) {
  if (!total) return undefined;
  return (used ?? 0) / total * 100;
}

function cpuPercent(server: Types.ServerListItem) {
  const stats = server.info.stats;
  return stats ? stats.cpu_perc : undefined;
}

function memPercent(server: Types.ServerListItem) {
  const stats = server.info.stats;
  return stats ? pct(stats.mem_used_gb, stats.mem_total_gb) : undefined;
}

function diskPercent(server: Types.ServerListItem) {
  const stats = server.info.stats;
  return stats ? pct(stats.disk_used_gb, stats.disk_total_gb) : undefined;
}

function onSort(sort: DataTableSort | null) {
  emit("update:sort", sort);
  if (props.onServerSort) {
    props.onServerSort(
      sort
        ? { sort_by: sort.key, sort_desc: sort.desc }
        : { sort_by: undefined, sort_desc: undefined },
    );
  }
}
</script>

<template>
  <DataTable
    :columns="columns"
    :rows="rows"
    :sort="sort ?? null"
    :manual-sort="!!onServerSort"
    :row-key="(row) => String((row as any).id)"
    :empty-title="tr('docker.noServers')"
    @update:sort="onSort"
  >
    <template #cell-Name="{ row }">
      <RouterLink :to="`/servers/${serverAt(row).id}`" class="server-link">
        <ServerIcon :id="serverAt(row).id" :size="15" />
        {{ serverAt(row).name }}
      </RouterLink>
    </template>

    <template #cell-Cpu="{ row }">
      <div class="stat-cell">
        <span
          v-if="cpuPercent(serverAt(row)) !== undefined"
          class="stat-value"
          :class="
            tone(
              cpuPercent(serverAt(row)),
              serverThresholds(serverAt(row)).cpuWarning,
              serverThresholds(serverAt(row)).cpuCritical,
            )
          "
        >
          {{ cpuPercent(serverAt(row))!.toFixed(1) }}%
        </span>
        <span v-else class="muted">—</span>
      </div>
    </template>

    <template #cell-Memory="{ row }">
      <div class="stat-cell">
        <span
          v-if="memPercent(serverAt(row)) !== undefined"
          class="stat-value"
          :class="
            tone(
              memPercent(serverAt(row)),
              serverThresholds(serverAt(row)).memWarning,
              serverThresholds(serverAt(row)).memCritical,
            )
          "
        >
          {{ memPercent(serverAt(row))!.toFixed(1) }}%
        </span>
        <span v-else class="muted">—</span>
      </div>
    </template>

    <template #cell-Disk="{ row }">
      <div class="stat-cell">
        <span
          v-if="diskPercent(serverAt(row)) !== undefined"
          class="stat-value"
          :class="
            tone(
              diskPercent(serverAt(row)),
              serverThresholds(serverAt(row)).diskWarning,
              serverThresholds(serverAt(row)).diskCritical,
            )
          "
        >
          {{ diskPercent(serverAt(row))!.toFixed(1) }}%
        </span>
        <span v-else class="muted">—</span>
      </div>
    </template>

    <template #cell-LoadAverage="{ row }">
      <div v-if="serverAt(row).info.stats?.load_average" class="load-cell">
        <span>
          <i class="muted">1m</i>
          {{ serverAt(row).info.stats!.load_average!.one.toFixed(2) }}
        </span>
        <span>
          <i class="muted">5m</i>
          {{ serverAt(row).info.stats!.load_average!.five.toFixed(2) }}
        </span>
        <span>
          <i class="muted">15m</i>
          {{ serverAt(row).info.stats!.load_average!.fifteen.toFixed(2) }}
        </span>
      </div>
      <span v-else class="muted">—</span>
    </template>

    <template #cell-Network="{ row }">
      <span v-if="serverAt(row).info.stats" class="stat-value">
        {{
          fmtBytes(
            (serverAt(row).info.stats!.network_ingress_bytes ?? 0) +
              (serverAt(row).info.stats!.network_egress_bytes ?? 0),
          )
        }}
        <i class="muted">/s</i>
      </span>
      <span v-else class="muted">—</span>
    </template>

    <template #cell-Version="{ row }">
      <ServerVersion :id="serverAt(row).id" />
    </template>
  </DataTable>
</template>

<style scoped>
.server-link {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  color: var(--accent);
  text-decoration: none;
  font-weight: 600;
}

.server-link:hover {
  text-decoration: underline;
}

.stat-cell {
  display: inline-flex;
  min-width: 62px;
}

.stat-value {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}

.stat-value.ok {
  color: var(--ok);
}

.stat-value.warn {
  color: var(--warn);
}

.stat-value.danger {
  color: var(--danger);
}

.load-cell {
  display: inline-flex;
  gap: 10px;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.load-cell i {
  margin-right: 3px;
  font-style: normal;
}
</style>
