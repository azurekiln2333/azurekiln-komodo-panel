<template>
  <div class="build-stats">
    <CfgGroup :label="t('resources.build.stats.title')" with-border>
      <div class="stat-row">
        <div class="stat">
          <span class="stat-label">{{ t("resources.build.stats.totalCount") }}</span>
          <strong class="stat-value">{{ stats?.total_count ?? 0 }}</strong>
        </div>
        <div class="stat">
          <span class="stat-label">{{ t("resources.build.stats.totalTime") }}</span>
          <strong class="stat-value">{{ totalTime }}</strong>
        </div>
      </div>

      <DataTable
        :columns="columns"
        :rows="rows"
        row-key="ts"
        :empty-title="t('resources.build.stats.empty')"
        :label="t('resources.build.stats.title')"
      >
        <template #cell-day="{ value }">{{ value }}</template>
    <template #cell-count="{ value }">
          <span class="ak-mono">{{ value }}</span>
        </template>
      </DataTable>

      <div class="stats-pager">
        <button
          type="button"
          class="ak-btn is-ghost"
          :disabled="page === 0"
          @click="page -= 1"
        >
          {{ t("resources.build.stats.newer") }}
        </button>
        <span class="ak-hint">
          {{ t("resources.build.stats.page", { page: page + 1 }) }}
        </span>
        <button
          type="button"
          class="ak-btn is-ghost"
          :disabled="!days.length"
          @click="page += 1"
        >
          {{ t("resources.build.stats.older") }}
        </button>
      </div>
    </CfgGroup>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useRead } from "@/lib/hooks";
import { DataTable, type DataTableColumn } from "@/ui";
import CfgGroup from "./CfgGroup.vue";
import { useResourceT } from "./use-resource-t";
import { fmtDuration } from "./resource-kit";

/** Monthly build stats, paged newest-first (GetBuildMonthlyStats). */
const props = defineProps<{ id: string }>();
const t = useResourceT();

const page = ref(0);

// Hoisted out of the computed: a query hook must run once at setup, not on
// every dependency change.
const stats = useRead(
  "GetBuildMonthlyStats",
  {},
  { refetchInterval: 30_000 },
).data;
void props;

const days = computed(() => stats.value?.days ?? []);

interface DayRow {
  ts: number;
  day: string;
  count: number;
  [key: string]: unknown;
}

const columns = computed<DataTableColumn[]>(() => [
  { key: "day", label: t("resources.build.stats.day") },
  { key: "count", label: t("resources.build.stats.count"), numeric: true },
]);

const rows = computed<DayRow[]>(() =>
  days.value.map((day) => ({
    ts: day.ts,
    day: fmtDay(day.time),
    count: day.count,
  })),
);

const totalTime = computed(() => {
  const ms = stats.value?.total_time ?? 0;
  return ms ? fmtDuration(Date.now() - ms, Date.now()) : "0s";
});

function fmtDay(ts: number) {
  if (!ts) return "—";
  // Day granularity only: a plain date keeps the slim runtime happy (no
  // calendar-specific Intl locale needed).
  const date = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
</script>

<style scoped>
.build-stats {
  min-width: 0;
}

.rp-info-grid > .build-stats {
  grid-column: 1 / -1;
}

.stat-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  min-width: 0;
}

.stat {
  display: grid;
  gap: 4px;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--ak-border);
  border-radius: var(--ak-radius-sm);
  background: var(--ak-surface);
}

.stat-label {
  color: var(--ak-muted);
  font-size: var(--ak-fs-xs);
  font-weight: 600;
}

.stat-value {
  color: var(--ak-ink);
  font-size: 18px;
  font-weight: 650;
  overflow-wrap: anywhere;
}

.stats-pager {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}
</style>
