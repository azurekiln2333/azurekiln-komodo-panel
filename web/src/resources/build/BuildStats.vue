<template>
  <div class="cfg-shell">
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

      <p v-if="!days.length" class="cfg-row-desc">
        {{ t("resources.build.stats.empty") }}
      </p>
      <table v-else class="tbl">
        <thead>
          <tr>
            <th>{{ t("resources.build.stats.day") }}</th>
            <th>{{ t("resources.build.stats.count") }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="day in days" :key="day.ts">
            <td>{{ fmtDay(day.time) }}</td>
            <td class="num">{{ day.count }}</td>
          </tr>
        </tbody>
      </table>

      <div class="stats-pager">
        <button
          type="button"
          class="btn btn-ghost"
          :disabled="page === 0"
          @click="page -= 1"
        >
          {{ t("resources.build.stats.newer") }}
        </button>
        <span class="cfg-row-desc">
          {{ t("resources.build.stats.page", { page: page + 1 }) }}
        </span>
        <button
          type="button"
          class="btn btn-ghost"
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
import CfgGroup from "./CfgGroup.vue";
import { useResourceT } from "./use-resource-t";
import { fmtDuration } from "./resource-kit";

/** Monthly build stats, paged newest-first (GetBuildMonthlyStats). */
const props = defineProps<{ id: string }>();
const t = useResourceT();

const page = ref(0);

const stats = computed(
  () =>
    useRead(
      "GetBuildMonthlyStats",
      {},
      { refetchInterval: 30_000 },
    ).data.value,
);
void props;

const days = computed(() => stats.value?.days ?? []);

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
