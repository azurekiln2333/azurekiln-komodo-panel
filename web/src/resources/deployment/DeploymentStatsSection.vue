<script setup lang="ts">
/**
 * Deployment stats tab: live Docker container stats from `GetDeploymentStats`
 * (CPU %, memory %, memory usage, network IO, block IO, PIDs), rendered with
 * `StatBar` + cards and refreshed every 5 seconds.
 *
 * Mirrors the `Stats` semantics of `komodo-main/ui/src/resources/deployment/tabs.tsx`.
 */
import { computed } from "vue";
import { Activity, HardDrive, MemoryStick, Network, RefreshCcw } from "@/ui/ak-icons";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import { Button, EmptyState, StatBar } from "@/ui";
import { deploymentIsDownOrUnknown } from "@/resources/deployment/deployment-utils";
import { useDeployment } from "@/resources/deployment/use-deployment";

const props = defineProps<{ deploymentId: string }>();

const { t } = useI18n();
const deployment = useDeployment(props.deploymentId);

const disabled = computed(() =>
  deploymentIsDownOrUnknown(deployment.value?.info.state),
);

const stats = useRead(
  "GetDeploymentStats",
  () => ({ deployment: props.deploymentId }),
  {
    enabled: computed(() => !disabled.value && !!props.deploymentId),
    refetchInterval: 5_000,
  },
);

/** `ContainerStats` carries the strings as Docker prints them ("1.23%"), so
 *  the numeric part is parsed for the bar widths while the raw string is shown. */
function pct(value: string | undefined): number | undefined {
  if (value == null) return undefined;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

const data = computed(() => stats.data.value ?? undefined);
const cpu = computed(() => pct(data.value?.cpu_perc));
const mem = computed(() => pct(data.value?.mem_perc));

const metrics = computed(() => [
  {
    key: "net_io",
    label: t("stats.network"),
    value: data.value?.net_io || "—",
  },
  {
    key: "block_io",
    label: t("stats.disk"),
    value: data.value?.block_io || "—",
  },
  {
    key: "pids",
    label: t("resources.tabProcesses"),
    value: data.value?.pids || "—",
  },
]);

const hasData = computed(() => !!data.value);

function refresh() {
  void stats.refetch();
}
</script>

<template>
  <div class="deploy-stats">
    <EmptyState
      v-if="disabled"
      :title="t('common.unavailable')"
      :description="t('common.noPermissionHint')"
    />
    <template v-else>
      <header class="deploy-stats__bar">
        <span class="deploy-stats__name">
          <Activity :size="15" />
          {{ data?.name || deployment?.name || t("docker.statsTitle") }}
        </span>
        <Button size="sm" variant="ghost" :loading="stats.isPending.value" @click="refresh">
          <RefreshCcw :size="14" />
          {{ t("common.refresh") }}
        </Button>
      </header>

      <p v-if="stats.error.value" class="ak-small ak-muted">{{ t("common.unexpectedError") }}</p>

      <div class="deploy-stats__gauges">
        <StatBar
          :label="t('stats.cpu')"
          :percent="cpu"
          :value="data?.cpu_perc"
          :tone="'auto'"
        />
        <StatBar
          :label="t('stats.memory')"
          :percent="mem"
          :value="data?.mem_perc"
          :sub="data?.mem_usage"
          :tone="'auto'"
        />
      </div>

      <div class="deploy-stats__cards">
        <article class="deploy-stats__card">
          <MemoryStick :size="16" />
          <span class="deploy-stats__card-label">{{ t("stats.memoryUsage") }}</span>
          <strong class="deploy-stats__card-value">{{ data?.mem_usage || "—" }}</strong>
        </article>
        <article v-for="metric in metrics" :key="metric.key" class="deploy-stats__card">
          <HardDrive v-if="metric.key === 'block_io'" :size="16" />
          <Network v-else-if="metric.key === 'net_io'" :size="16" />
          <Activity v-else :size="16" />
          <span class="deploy-stats__card-label">{{ metric.label }}</span>
          <strong class="deploy-stats__card-value">{{ metric.value }}</strong>
        </article>
      </div>

      <p v-if="!hasData && stats.isPending.value" class="ak-small ak-muted">
        {{ t("common.loading") }}
      </p>
    </template>
  </div>
</template>

<style scoped>
.deploy-stats {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  /* Spans the full row of ResourcePage's .rp-info-grid. */
  grid-column: 1 / -1;
}

.deploy-stats__bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.deploy-stats__name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.92rem;
  font-weight: 600;
  color: var(--text);
}

.deploy-stats__gauges {
  display: grid;
  gap: 12px;
}

.deploy-stats__cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 10px;
}

.deploy-stats__card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  background: var(--panel-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-8, 8px);
  color: var(--muted);
}

.deploy-stats__card-label {
  font-size: 0.78rem;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.deploy-stats__card-value {
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--text);
  word-break: break-all;
}
</style>
