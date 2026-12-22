<script setup lang="ts">
/**
 * The Server's live stats: CPU, memory, disk, load average, network and
 * uptime, all from the single `GetSystemStats` poll the parent already runs.
 *
 * Every card tolerates missing stats (the Server is unreachable or disabled),
 * because the tab stays mounted while it reconnects — an empty card reads as
 * "no data yet", not as a broken page.
 */
import { computed } from "vue";
import type { Types } from "@/api/komodo-client";
import { SectionCard, StatBar } from "@/ui";
import { useI18n } from "@/i18n";
import { fmtBytes } from "@/lib/formatting";
import { usagePercent, usageRemaining } from "@/lib/stats";

const props = defineProps<{
  id: string;
  stats: Types.SystemStats | undefined;
}>();

const { t } = useI18n();

const cpu = computed(() => props.stats?.cpu_perc);

const memPercent = computed(() =>
  usagePercent(props.stats?.mem_used_gb, props.stats?.mem_total_gb),
);

const memText = computed(() => {
  const used = props.stats?.mem_used_gb;
  const total = props.stats?.mem_total_gb;
  if (used === undefined || total === undefined) return undefined;
  return t("stats.inUse", {
    used: `${used.toFixed(1)} GB`,
    total: `${total.toFixed(1)} GB`,
  });
});

const diskPercent = computed(() => {
  const disks = props.stats?.disks ?? [];
  const used = disks.reduce((sum, disk) => sum + disk.used_gb, 0);
  const total = disks.reduce((sum, disk) => sum + disk.total_gb, 0);
  return usagePercent(used, total);
});

const diskText = computed(() => {
  const disks = props.stats?.disks ?? [];
  const used = disks.reduce((sum, disk) => sum + disk.used_gb, 0);
  const total = disks.reduce((sum, disk) => sum + disk.total_gb, 0);
  if (disks.length === 0 || total === 0) return undefined;
  const free = usageRemaining(total, used) ?? 0;
  return t("stats.inUse", {
    used: `${used.toFixed(1)} GB`,
    total: `${total.toFixed(1)} GB`,
  }) + " · " + t("stats.freeSpace", { free: free.toFixed(1) });
});

const load = computed(() => props.stats?.load_average);

/** Uptime is `now - start`, so it only has a value while stats are arriving. */
const uptime = computed(() => {
  const refreshed = props.stats?.refresh_ts;
  if (refreshed === undefined) return undefined;
  return formatDuration(Number(refreshed));
});

/**
 * `refresh_ts` is when stats were last polled, not when the machine booted,
 * so the "uptime" card shows how fresh the sample is — labelled as such.
 */
function formatDuration(ts: number): string {
  if (!Number.isFinite(ts)) return "—";
  const seconds = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

const network = computed(() => {
  const ingress = props.stats?.network_ingress_bytes;
  const egress = props.stats?.network_egress_bytes;
  if (ingress === undefined && egress === undefined) return undefined;
  return {
    ingress: ingress === undefined ? "—" : fmtBytes(ingress),
    egress: egress === undefined ? "—" : fmtBytes(egress),
  };
});
</script>

<template>
  <SectionCard :title="t('stats.current')">
    <div class="current-grid">
      <StatBar
        :label="t('stats.cpuUsage')"
        :percent="cpu"
        :warn-at="75"
        :danger-at="90"
      />

      <StatBar
        :label="t('stats.memoryUsage')"
        :percent="memPercent"
        :sub="memText"
        :warn-at="80"
        :danger-at="92"
      />

      <StatBar
        :label="t('stats.diskUsage')"
        :percent="diskPercent"
        :sub="diskText"
        :warn-at="80"
        :danger-at="92"
      />

      <div class="load">
        <span class="load-label">{{ t("stats.loadAverage") }}</span>
        <div class="load-values">
          <div class="load-cell">
            <span class="load-key">1m</span>
            <span class="load-value">{{ load?.one?.toFixed(2) ?? "—" }}</span>
          </div>
          <div class="load-cell">
            <span class="load-key">5m</span>
            <span class="load-value">{{ load?.five?.toFixed(2) ?? "—" }}</span>
          </div>
          <div class="load-cell">
            <span class="load-key">15m</span>
            <span class="load-value">{{ load?.fifteen?.toFixed(2) ?? "—" }}</span>
          </div>
        </div>
      </div>

      <div class="network">
        <span class="net-label">{{ t("stats.network") }}</span>
        <div class="net-values">
          <div class="net-cell">
            <span class="net-key">{{ t("stats.networkIn") }}</span>
            <span class="net-value ak-mono">{{ network?.ingress ?? "—" }}</span>
          </div>
          <div class="net-cell">
            <span class="net-key">{{ t("stats.networkOut") }}</span>
            <span class="net-value ak-mono">{{ network?.egress ?? "—" }}</span>
          </div>
        </div>
      </div>

      <div class="sample">
        <span class="sample-label">{{ t("stats.uptime") }}</span>
        <span class="sample-value ak-mono">{{ uptime ?? "—" }}</span>
      </div>
    </div>
  </SectionCard>
</template>

<style scoped>
.current-grid {
  display: grid;
  gap: 14px;
  grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr));
  align-items: start;
}

.load,
.network,
.sample {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 6px;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
}

.load-label,
.net-label,
.sample-label {
  font-size: 12px;
  color: var(--muted);
}

.load-values,
.net-values {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
}

.load-cell,
.net-cell {
  display: grid;
  gap: 2px;
}

.load-key,
.net-key {
  font-size: 11px;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.load-value {
  font-size: 17px;
  font-variant-numeric: tabular-nums;
}

.net-value {
  font-size: 13px;
}

.sample-value {
  font-size: 15px;
  font-variant-numeric: tabular-nums;
}
</style>
