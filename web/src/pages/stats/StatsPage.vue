<script setup lang="ts">
/**
 * Global `/stats`: current + historical system metrics across every server.
 *
 * Top to bottom:
 *  - filters: server multi-selector, sort field, search, tags
 *  - current summary: reachable/unreachable/disabled counts plus aggregated
 *    CPU / memory / disk `StatBar`s
 *  - historical: six multi-server `LineChart` cards (CPU, memory, disk, load,
 *    ingress, egress) for up to eight reachable servers, with a granularity
 *    picker
 *  - the same servers as a comparison table
 */
import { computed, ref } from "vue";
import {
  Cpu,
  Download,
  HardDrive,
  MemoryStick,
  Server as ServerIcon,
  Upload,
} from "@/ui/ak-icons";
import { Types } from "@/api/komodo-client";
import {
  useDebouncedTermSearch,
  useIsAuthenticated,
  useRead,
  useSetTitle,
  useStatsGranularity,
  useTagsFilter,
} from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { usagePercent } from "@/lib/stats";
import {
  fmtChartTime,
  historicalRefetchMs,
  statValue,
  type StatType,
} from "@/lib/stat-charts";
import { timelengthMs } from "@/lib/timelength";
import { ResourceMultiSelector } from "@/resources/shared/ResourceMultiSelector.vue";
import {
  DataTable,
  InfoCard,
  LineChart,
  PageFrame,
  SearchInput,
  SectionCard,
  Segmented,
  StatBar,
  StatusBadge,
  type DataTableColumn,
  type LineChartSeries,
} from "@/ui";

const { t } = useI18n();

useSetTitle(t("stats.title"));

/* ------------------------------------------------------------------ filters */

const granularity = useStatsGranularity();
const setGranularity = (value: Types.Timelength) => {
  granularity.value = value;
};
const { search, terms } = useDebouncedTermSearch({});
const tags = useTagsFilter();

/** Server ids picked in the multi-selector; empty means "all". */
const selectedServers = ref<string[]>([]);

const sortBy = ref<Types.ServerSortBy>(Types.ServerSortBy.LoadAverage);
const sortOptions = computed(() => [
  { value: Types.ServerSortBy.LoadAverage, label: t("stats.loadAverage") },
  { value: Types.ServerSortBy.Cpu, label: t("stats.cpu") },
  { value: Types.ServerSortBy.Memory, label: t("stats.memory") },
  { value: Types.ServerSortBy.Disk, label: t("stats.disk") },
  { value: Types.ServerSortBy.Network, label: t("stats.network") },
]);

const serversData = useRead(
  "ListServers",
  computed(() => ({
    query: { terms: terms.value, tags: tags.value },
    limit: 0,
    sort_by: sortBy.value,
    sort_desc: true,
  })),
  { refetchInterval: 30_000 },
).data;

const servers = computed(() => serversData.value ?? []);

/** Fixed categorical palette: colours are assigned by position, so filtering
 * never repaints the remaining series. */
const SERVER_COLORS = [
  "var(--chart-accent)",
  "#e8590c",
  "#0ca678",
  "#be4bdb",
  "#f03e3e",
  "#1098ad",
  "#7950f2",
  "#d6336c",
];

/** Beyond this many series a chart is unreadable; colours would repeat. */
const MAX_CHART_SERVERS = SERVER_COLORS.length;

const serverColors = computed(() => {
  const colors = new Map<string, string>();
  servers.value.forEach((server, index) => {
    colors.set(server.id, SERVER_COLORS[index % SERVER_COLORS.length]);
  });
  return colors;
});

const visibleServers = computed(() =>
  selectedServers.value.length
    ? servers.value.filter((server) => selectedServers.value.includes(server.id))
    : servers.value,
);

/* ---------------------------------------------------------- current summary */

const okCount = computed(
  () =>
    visibleServers.value.filter((s) => s.info.state === Types.ServerState.Ok)
      .length,
);

const disabledCount = computed(
  () =>
    visibleServers.value.filter(
      (s) => s.info.state === Types.ServerState.Disabled,
    ).length,
);

const unreachableCount = computed(
  () => visibleServers.value.length - okCount.value - disabledCount.value,
);

/** Reachable servers; their list items already carry the latest stats. */
const reachableStats = computed(() =>
  visibleServers.value.flatMap((server) =>
    server.info.state === Types.ServerState.Ok && server.info.stats
      ? [server.info.stats]
      : [],
  ),
);

const avgCpu = computed(() =>
  reachableStats.value.length
    ? reachableStats.value.reduce((acc, s) => acc + s.cpu_perc, 0) /
      reachableStats.value.length
    : undefined,
);

const memUsed = computed(() =>
  reachableStats.value.reduce((acc, s) => acc + s.mem_used_gb, 0),
);
const memTotal = computed(() =>
  reachableStats.value.reduce((acc, s) => acc + s.mem_total_gb, 0),
);
const diskUsed = computed(() =>
  reachableStats.value.reduce((acc, s) => acc + s.disk_used_gb, 0),
);
const diskTotal = computed(() =>
  reachableStats.value.reduce((acc, s) => acc + s.disk_total_gb, 0),
);

/* -------------------------------------------------------------- historical */

/** The servers actually charted: reachable, capped at the palette size. */
const chartServers = computed(() =>
  visibleServers.value
    .filter((server) => server.info.state === Types.ServerState.Ok)
    .slice(0, MAX_CHART_SERVERS),
);

const authenticated = useIsAuthenticated();

/**
 * One historical query per charted server, polled at the granularity's own
 * cadence. Eight explicit reads keep every response typed; slots past the
 * charted server count stay disabled.
 */
function historicalSlot(slot: number) {
  return useRead(
    "GetHistoricalServerStats",
    computed(() => ({
      server: chartServers.value[slot]?.id ?? "",
      granularity: granularity.value as Types.Timelength,
    })),
    {
      enabled: computed(() => !!chartServers.value[slot] && authenticated.value),
      refetchInterval: computed(() => historicalRefetchMs(granularity.value)),
    },
  );
}

const historical = [
  historicalSlot(0),
  historicalSlot(1),
  historicalSlot(2),
  historicalSlot(3),
  historicalSlot(4),
  historicalSlot(5),
  historicalSlot(6),
  historicalSlot(7),
];

const isPending = computed(() =>
  historical.some(
    (slot, index) => index < chartServers.value.length && slot.isPending.value,
  ),
);

/** Merge each charted server's records into one point per bucket. Core aligns
 * buckets to the granularity, so exact `ts` matching is safe. */
function buildChartData(type: StatType): {
  times: number[];
  series: LineChartSeries[];
} {
  const byTs = new Map<number, Record<string, number>>();

  chartServers.value.forEach((server, index) => {
    for (const record of historical[index]?.data.value?.stats ?? []) {
      const entry = byTs.get(record.ts) ?? {};
      entry[server.name] = statValue(record, type);
      byTs.set(record.ts, entry);
    }
  });

  const times = [...byTs.keys()].sort((a, b) => a - b);
  const series: LineChartSeries[] = chartServers.value
    .filter((server) =>
      times.some((ts) => byTs.get(ts)?.[server.name] != null),
    )
    .map((server) => ({
      name: server.name,
      color: serverColors.value.get(server.id) ?? SERVER_COLORS[0],
      values: times.map((ts) => byTs.get(ts)?.[server.name] ?? null),
    }));

  return { times, series };
}

const isNetworkStat = (type: StatType) =>
  type === "Network Ingress" || type === "Network Egress";

/** The six charts, in display order. */
const STAT_CHARTS = [
  { type: "Cpu" as StatType, label: t("stats.cpuUsage"), icon: Cpu, unit: "%" },
  { type: "Memory" as StatType, label: t("stats.memoryUsage"), icon: MemoryStick, unit: "%" },
  { type: "Disk" as StatType, label: t("stats.diskUsage"), icon: HardDrive, unit: "%" },
  { type: "Load Average" as StatType, label: t("stats.loadAverage1m"), icon: Cpu, unit: "" },
  { type: "Network Ingress" as StatType, label: t("stats.networkIn"), icon: Download, unit: " GB" },
  { type: "Network Egress" as StatType, label: t("stats.networkOut"), icon: Upload, unit: " GB" },
];

/** Network values arrive as bytes; the chart reads in GB. */
function inChartUnit(type: StatType, values: Array<number | null>) {
  if (!isNetworkStat(type)) return values;
  return values.map((value) => (value == null ? null : value / 1024 ** 3));
}

const chartCards = computed(() =>
  STAT_CHARTS.map((chart) => {
    const data = buildChartData(chart.type);
    return {
      ...chart,
      times: data.times,
      series: data.series.map((series) => ({
        ...series,
        values: inChartUnit(chart.type, series.values),
      })),
      yMax:
        chart.type === "Cpu" || chart.type === "Memory" || chart.type === "Disk"
          ? 100
          : undefined,
    };
  }),
);

/* ------------------------------------------------------------------- table */

const tableColumns = computed<DataTableColumn[]>(() => [
  { key: "name", label: t("common.name"), sortable: true },
  { key: "state", label: t("common.status"), width: "140px" },
  { key: "cpu", label: t("stats.cpu"), numeric: true, width: "110px" },
  { key: "mem", label: t("stats.memory"), numeric: true, width: "110px" },
  { key: "disk", label: t("stats.disk"), numeric: true, width: "110px" },
  { key: "load", label: t("stats.loadAverage"), numeric: true, width: "110px" },
]);

interface ServerRow {
  [key: string]: unknown;
  id: string;
  name: string;
  state: string;
  cpu?: number;
  mem?: number;
  disk?: number;
  load?: number;
}

const tableRows = computed<ServerRow[]>(() =>
  visibleServers.value.map((server) => {
    const stats =
      server.info.state === Types.ServerState.Ok ? server.info.stats : undefined;
    return {
      id: server.id,
      name: server.name,
      state: server.info.state,
      cpu: stats?.cpu_perc,
      mem: usagePercent(stats?.mem_used_gb, stats?.mem_total_gb),
      disk: usagePercent(stats?.disk_used_gb, stats?.disk_total_gb),
      load: stats?.load_average?.one,
    };
  }),
);

function fmtPercent(value: number | undefined): string {
  return value == null ? "—" : `${value.toFixed(1)}%`;
}

/**
 * Colour band for a usage cell: `ok` under 75%, `warn` 75–89%, `danger` at 90%
 * and above. Mirrors `StatBar`'s default `warnAt` / `dangerAt` so the table and
 * the summary bars above it never disagree.
 */
function usageTone(
  percent: number | undefined,
): "is-success" | "is-warning" | "is-danger" {
  if (percent == null || !Number.isFinite(percent)) return "is-success";
  if (percent >= 90) return "is-danger";
  if (percent >= 75) return "is-warning";
  return "is-success";
}

/** Keeps a bar inside its track for out-of-range readings. */
function clampPct(percent: number | undefined): number {
  if (percent == null || !Number.isFinite(percent)) return 0;
  return Math.min(100, Math.max(0, percent));
}

/* The granularity picker offers the fixed Komodo timelengths. */
const GRANULARITIES = [
  Types.Timelength.FifteenSeconds,
  Types.Timelength.OneMinute,
  Types.Timelength.FiveMinutes,
  Types.Timelength.FifteenMinutes,
  Types.Timelength.ThirtyMinutes,
  Types.Timelength.OneHour,
  Types.Timelength.SixHours,
  Types.Timelength.OneDay,
];

/** Granularity labels, e.g. "15s" / "1h". */
function granularityLabel(value: string): string {
  const ms = timelengthMs(value);
  if (!ms) return value;
  if (ms < 60_000) return `${ms / 1000}s`;
  if (ms < 3_600_000) return `${ms / 60_000}m`;
  if (ms < 86_400_000) return `${ms / 3_600_000}h`;
  return `${ms / 86_400_000}d`;
}

/** `v-model` for the Segmented control, narrowed back to a Timelength. */
const granularityModel = computed({
  get: () => granularity.value,
  set: (value: string | number) => setGranularity(value as Types.Timelength),
});
</script>

<template>
  <PageFrame :title="t('stats.title')" :subtitle="t('stats.description')">
    <template #actions>
      <div class="stats-toolbar">
        <ResourceMultiSelector
          type="Server"
          v-model="selectedServers"
        />

        <Segmented
          v-model="sortBy"
          :options="sortOptions"
          :aria-label="t('stats.sortBy')"
        />

        <SearchInput
          :model-value="search"
          :placeholder="t('common.searchPlaceholder')"
        />

        <TagsFilter />
      </div>
    </template>

    <p v-if="!servers.length" class="stats-empty ak-muted">
      {{ t("stats.noServers") }}
    </p>

    <template v-else>
      <!-- current summary -->
      <SectionCard :title="t('stats.current')">
        <div class="stats-summary ak-summary">
          <InfoCard :label="t('stats.servers')">
            <template #icon>
              <ServerIcon :size="16" aria-hidden="true" />
            </template>
            <p class="stats-summary__line">
              {{
                t("stats.reachable", {
                  ok: okCount,
                  total: visibleServers.length,
                })
              }}
            </p>
            <p class="stats-summary__sub">
              <span v-if="unreachableCount > 0" class="text-danger">
                {{ t("stats.unreachable", { count: unreachableCount }) }}
              </span>
              <span v-if="disabledCount > 0" class="ak-muted">
                {{ t("stats.disabledCount", { count: disabledCount }) }}
              </span>
            </p>
          </InfoCard>

          <StatBar
            :label="t('stats.cpu')"
            :percent="avgCpu"
            :sub="t('stats.averageAcross', { count: reachableStats.length })"
          >
            <template #icon>
              <Cpu :size="14" aria-hidden="true" />
            </template>
          </StatBar>

          <StatBar
            :label="t('stats.memory')"
            :percent="usagePercent(memUsed, memTotal)"
            :sub="
              t('stats.inUse', {
                used: memUsed.toFixed(1) + ' GB',
                total: memTotal.toFixed(1) + ' GB',
              })
            "
          >
            <template #icon>
              <MemoryStick :size="14" aria-hidden="true" />
            </template>
          </StatBar>

          <StatBar
            :label="t('stats.disk')"
            :percent="usagePercent(diskUsed, diskTotal)"
            :sub="
              t('stats.inUse', {
                used: diskUsed.toFixed(1) + ' GB',
                total: diskTotal.toFixed(1) + ' GB',
              })
            "
          >
            <template #icon>
              <HardDrive :size="14" aria-hidden="true" />
            </template>
          </StatBar>
        </div>
      </SectionCard>

      <!-- historical -->
      <SectionCard :title="t('stats.historical')">
        <template #actions>
          <Segmented
            v-model="granularityModel"
            :options="
              GRANULARITIES.map((value) => ({
                value,
                label: granularityLabel(value),
              }))
            "
            :aria-label="t('stats.granularity')"
          />
        </template>

        <p v-if="visibleServers.length > MAX_CHART_SERVERS" class="ak-small ak-muted">
          {{
            t("stats.chartingFirst", {
              shown: MAX_CHART_SERVERS,
              total: visibleServers.length,
            })
          }}
        </p>

        <div class="stats-charts" :aria-busy="isPending">
          <article
            v-for="chart in chartCards"
            :key="chart.type"
            class="chart-card"
          >
            <header class="chart-card-head">
              <h3>
                <component :is="chart.icon" :size="15" aria-hidden="true" />
                {{ chart.label }}
              </h3>
              <span class="chart-unit">{{ chart.unit.trim() || "%" }}</span>
            </header>

            <LineChart
              :times="chart.times"
              :series="chart.series"
              :unit="chart.unit"
              :y-max="chart.yMax"
              :height="200"
              :title="chart.label"
              :format-time="fmtChartTime"
            />
          </article>
        </div>
      </SectionCard>

      <!-- comparison table -->
      <SectionCard :title="t('stats.servers')">
        <DataTable
          :columns="tableColumns"
          :rows="tableRows"
          row-key="id"
          :label="t('stats.servers')"
        >
          <template #cell-name="{ row }">
            <RouterLink
              :to="`/servers/${(row as ServerRow).id}`"
              class="stats-link"
            >
              {{ (row as ServerRow).name }}
            </RouterLink>
          </template>
          <template #cell-state="{ row }">
            <StatusBadge :label="(row as ServerRow).state" />
          </template>
          <template #cell-cpu="{ row }">
            <div class="stats-usage">
              <span class="stats-usage__value">{{ fmtPercent((row as ServerRow).cpu) }}</span>
              <div
                v-if="(row as ServerRow).cpu != null"
                class="ak-progress"
                :class="usageTone((row as ServerRow).cpu)"
              >
                <i :style="{ width: clampPct((row as ServerRow).cpu) + '%' }" />
              </div>
            </div>
          </template>
          <template #cell-mem="{ row }">
            <div class="stats-usage">
              <span class="stats-usage__value">{{ fmtPercent((row as ServerRow).mem) }}</span>
              <div
                v-if="(row as ServerRow).mem != null"
                class="ak-progress"
                :class="usageTone((row as ServerRow).mem)"
              >
                <i :style="{ width: clampPct((row as ServerRow).mem) + '%' }" />
              </div>
            </div>
          </template>
          <template #cell-disk="{ row }">
            <div class="stats-usage">
              <span class="stats-usage__value">{{ fmtPercent((row as ServerRow).disk) }}</span>
              <div
                v-if="(row as ServerRow).disk != null"
                class="ak-progress"
                :class="usageTone((row as ServerRow).disk)"
              >
                <i :style="{ width: clampPct((row as ServerRow).disk) + '%' }" />
              </div>
            </div>
          </template>
          <template #cell-load="{ row }">
            {{
              (row as ServerRow).load == null
                ? "—"
                : ((row as ServerRow).load as number).toFixed(2)
            }}
          </template>
        </DataTable>
      </SectionCard>
    </template>
  </PageFrame>
</template>

<style scoped>
.stats-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  min-width: 0;
  max-width: 100%;
}

.stats-empty {
  margin: 0;
}

/* Inline percentage + usage bar used by the comparison table's cpu/mem/disk
 * cells. The bar reuses the global `.ak-progress` track and tone classes so it
 * matches the StatBars in the summary row above. */
.stats-usage {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 5px;
  min-width: 96px;
}

.stats-usage__value {
  font-family: var(--mono);
  font-variant-numeric: tabular-nums;
  font-size: 12.5px;
}

.stats-summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr));
  gap: 12px;
  align-items: stretch;
  min-width: 0;
}

.stats-summary > * {
  min-width: 0;
}

.stats-summary__line {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
}

.stats-summary__sub {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin: 0;
  font-size: 12px;
}

.stats-charts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(360px, 100%), 1fr));
  gap: 12px;
  min-width: 0;
}

.chart-card {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--panel-2);
}

.chart-card-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.chart-card-head h3 {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: var(--text);
  font-size: 13px;
  font-weight: 650;
  overflow-wrap: anywhere;
}

.chart-unit {
  margin-left: auto;
  color: var(--muted);
  font-family: var(--mono);
  font-size: 11px;
}

.stats-link {
  color: var(--accent-text);
  text-decoration: none;
}

.stats-link:hover {
  text-decoration: underline;
}

.text-danger {
  color: var(--danger);
}

@media (max-width: 640px) {
  .stats-charts {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
