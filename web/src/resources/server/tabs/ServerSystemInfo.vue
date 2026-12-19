<script setup lang="ts">
/**
 * System information and the Periphery's own report: OS, kernel, CPU, cores,
 * memory and disk totals; then what Periphery says about itself (version,
 * public key, Docker connectivity, terminals disabled, stats cadence).
 */
import { computed } from "vue";
import type { Types } from "@/api/komodo-client";
import { InfoCard } from "@/ui";
import { useI18n } from "@/i18n";
import { tr } from "../labels";

const props = withDefaults(
  defineProps<{
    info: Types.SystemInformation | undefined;
    periphery: Types.PeripheryInformation | undefined;
    stats: Types.SystemStats | undefined;
  }>(),
  {},
);

const { t } = useI18n();

const diskTotalGb = computed(
  () => props.stats?.disks?.reduce((sum, disk) => sum + disk.total_gb, 0) ?? 0,
);

const cards = computed(() => [
  {
    label: tr("docker.hostName"),
    value: props.info?.host_name || props.info?.name || "—",
    mono: true,
  },
  { label: tr("docker.os"), value: props.info?.os || "—", mono: false },
  { label: tr("docker.kernel"), value: props.info?.kernel || "—", mono: true },
  { label: tr("docker.cpuBrand"), value: props.info?.cpu_brand || "—", mono: false },
  { label: tr("docker.cpuArch"), value: props.info?.cpu_arch || "—", mono: true },
  {
    label: tr("docker.coreCount"),
    value: props.info
      ? tr("docker.coreCountValue", {
          physical: props.info.core_count ?? 0,
          logical: props.info.logical_core_count ?? 0,
        })
      : "—",
    mono: false,
  },
  {
    label: tr("docker.totalMemory"),
    value: props.stats
      ? `${props.stats.mem_total_gb.toFixed(2)} GB`
      : "—",
    mono: true,
  },
  {
    label: tr("docker.totalDisk"),
    value: diskTotalGb.value ? `${diskTotalGb.value.toFixed(2)} GB` : "—",
    mono: true,
  },
]);

const peripheryCard = computed(() => {
  const p = props.periphery;
  if (!p) return undefined;
  return {
    version: p.version || "—",
    publicKey: p.public_key || "—",
    dockerConnected: p.docker_connected,
    terminalsDisabled: p.terminals_disabled,
    containerTerminalsDisabled: p.container_terminals_disabled,
    statsPollingRate: p.stats_polling_rate,
    publicIp: p.public_ip,
  };
});
</script>

<template>
  <section class="system-info">
    <h3 class="section-title">{{ tr("docker.systemInfo") }}</h3>
    <div class="info-grid">
      <InfoCard
        v-for="card in cards"
        :key="card.label"
        :label="card.label"
        :value="card.value"
        :mono="card.mono"
      />
    </div>

    <template v-if="peripheryCard">
      <h3 class="section-title">{{ tr("docker.peripheryInfo") }}</h3>
      <div class="info-grid">
        <InfoCard
          :label="tr('docker.peripheryVersion')"
          :value="peripheryCard.version"
          mono
        />
        <InfoCard
          :label="tr('docker.peripheryDocker')"
          :value="
            peripheryCard.dockerConnected
              ? tr('docker.connected')
              : tr('docker.notConnected')
          "
        />
        <InfoCard
          :label="tr('docker.statsPollingRate')"
          :value="peripheryCard.statsPollingRate || '—'"
          mono
        />
        <InfoCard
          :label="tr('docker.peripheryTerminals')"
          :value="
            peripheryCard.terminalsDisabled
              ? t('common.disabled')
              : t('common.enabled')
          "
        />
        <InfoCard
          v-if="peripheryCard.publicIp"
          :label="tr('docker.publicIp')"
          :value="peripheryCard.publicIp"
          mono
        />
      </div>
    </template>
  </section>
</template>

<style scoped>
.system-info {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  min-width: 0;
}

.section-title {
  margin: 0;
  font-size: 15px;
  font-weight: 650;
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(200px, 100%), 1fr));
  gap: 10px;
  min-width: 0;
}
</style>
