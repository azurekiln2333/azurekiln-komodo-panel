<script setup lang="ts">
/**
 * Historical stats for a Server.
 *
 * One `GetHistoricalServerStats` read, keyed by the chosen granularity, and
 * one line chart per `STAT_TYPE_ORDER` entry plotted from the same record
 * page — so changing the granularity refetches once and every chart updates
 * together.
 *
 * `next_page` is only a target for a future "older" control; the recent page
 * (`page` omitted) is what the Server tab shows.
 */
import { computed, ref } from "vue";
import { Types } from "@/api/komodo-client";
import { SectionCard, Segmented, LineChart, EmptyState } from "@/ui";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import {
  STAT_TYPE_ORDER,
  statUnit,
  statValue,
  historicalRefetchMs,
  fmtChartTime,
  type StatType,
} from "@/lib/stat-charts";

const props = defineProps<{ id: string }>();

const { t } = useI18n();

const GRANULARITIES = [
  Types.Timelength.FifteenSeconds,
  Types.Timelength.OneMinute,
  Types.Timelength.FiveMinutes,
  Types.Timelength.TenMinutes,
  Types.Timelength.ThirtyMinutes,
  Types.Timelength.OneHour,
  Types.Timelength.OneDay,
] as const;

const granularity = ref<Types.Timelength>(Types.Timelength.OneMinute);

const options = computed(() =>
  GRANULARITIES.map((value) => ({
    value,
    label: t(granularityLabel(value)),
  })),
);

function granularityLabel(value: Types.Timelength): string {
  switch (value) {
    case Types.Timelength.FifteenSeconds:
      return "stats.granularity15s";
    case Types.Timelength.OneMinute:
      return "stats.granularity1m";
    case Types.Timelength.FiveMinutes:
      return "stats.granularity5m";
    case Types.Timelength.TenMinutes:
      return "stats.granularity10m";
    case Types.Timelength.ThirtyMinutes:
      return "stats.granularity30m";
    case Types.Timelength.OneHour:
      return "stats.granularityHour";
    default:
      return "stats.granularityDay";
  }
}

const { data, isPending } = useRead(
  "GetHistoricalServerStats",
  () => ({
    server: props.id,
    granularity: granularity.value,
  }),
  {
    refetchInterval: computed(() =>
      historicalRefetchMs(granularity.value),
    ),
  },
);

const records = computed<Types.SystemStatsRecord[]>(
  () => data.value?.stats ?? [],
);

const times = computed(() => records.value.map((record) => Number(record.ts)));

const spanMs = computed(() => {
  const list = times.value;
  if (list.length < 2) return 0;
  return Math.max(...list) - Math.min(...list);
});

function chartTitle(type: StatType): string {
  switch (type) {
    case "Cpu":
      return t("stats.cpuUsage");
    case "Memory":
      return t("stats.memoryUsage");
    case "Disk":
      return t("stats.diskUsage");
    case "Load Average":
      return t("stats.loadAverage");
    case "Network Ingress":
      return t("stats.networkIn");
    case "Network Egress":
      return t("stats.networkOut");
  }
}

function chartUnit(type: StatType): string {
  const unit = statUnit(type);
  if (unit === "percent") return "%";
  if (unit === "bytes") return "B";
  return "";
}

const SERIES_COLORS: Record<StatType, string> = {
  Cpu: "var(--accent)",
  Memory: "var(--ok)",
  Disk: "var(--warn)",
  "Load Average": "var(--accent)",
  "Network Ingress": "var(--ok)",
  "Network Egress": "var(--warn)",
};

function series(type: StatType) {
  return [
    {
      name: chartTitle(type),
      color: SERIES_COLORS[type],
      values: records.value.map((record) => statValue(record, type)),
    },
  ];
}
</script>

<template>
  <SectionCard :title="t('stats.historical')">
    <template #actions>
      <div class="granularity">
        <span class="granularity-label">{{ t("stats.granularity") }}</span>
        <Segmented
          :model-value="granularity"
          :options="options"
          :aria-label="t('stats.granularity')"
          @update:model-value="granularity = $event as Types.Timelength"
        />
      </div>
    </template>

    <EmptyState
      v-if="records.length === 0 && !isPending"
      compact
      :title="t('stats.historical')"
      :message="t('common.emptyHint')"
    />

    <div v-else class="charts">
      <div v-for="type in STAT_TYPE_ORDER" :key="type" class="chart">
        <LineChart
          :title="chartTitle(type)"
          :times="times"
          :series="series(type)"
          :unit="chartUnit(type)"
          :height="200"
          :format-time="(ts: number) => fmtChartTime(ts, spanMs)"
        />
      </div>
    </div>
  </SectionCard>
</template>

<style scoped>
.granularity {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.granularity-label {
  font-size: 12px;
  color: var(--muted);
}

.charts {
  display: grid;
  gap: 18px;
  grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr));
}

.chart {
  min-width: 0;
}
</style>
