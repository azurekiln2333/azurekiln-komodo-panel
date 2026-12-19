<script setup lang="ts">
/**
 * Per-mount disk usage for a Server.
 *
 * The mounts come from the same `GetSystemStats` poll as the current-stats
 * cards, so this section costs nothing extra: one `StatBar` per mount, with
 * the filesystem as its sub-line. A mount that is not listed in the config's
 * `ignore_mounts` is not hidden here — ignoring is a monitoring decision
 * (it silences alerts), not a display one.
 */
import { computed } from "vue";
import type { Types } from "@/api/komodo-client";
import { EmptyState, SectionCard, StatBar } from "@/ui";
import { useI18n } from "@/i18n";
import { usagePercent } from "@/lib/stats";

const props = defineProps<{
  stats: Types.SystemStats | undefined;
}>();

const { t } = useI18n();

const mounts = computed(() => props.stats?.disks ?? []);

const rows = computed(() =>
  mounts.value.map((disk) => ({
    mount: disk.mount,
    fileSystem: disk.file_system,
    percent: usagePercent(disk.used_gb, disk.total_gb),
    used: disk.used_gb,
    total: disk.total_gb,
  })),
);
</script>

<template>
  <SectionCard :title="t('stats.diskUsage')">
    <EmptyState
      v-if="rows.length === 0"
      compact
      :title="t('stats.diskUsage')"
      :message="t('common.emptyHint')"
    />

    <div v-else class="disks">
      <div v-for="row in rows" :key="row.mount" class="disk-row">
        <StatBar
          :label="row.mount"
          :percent="row.percent"
          :value="row.percent !== undefined ? `${row.percent.toFixed(1)}%` : undefined"
          :sub="`${row.fileSystem} · ${row.used.toFixed(1)} GB / ${row.total.toFixed(1)} GB`"
          :warn-at="80"
          :danger-at="92"
        />
      </div>
    </div>
  </SectionCard>
</template>

<style scoped>
.disks {
  display: grid;
  gap: 12px;
}

.disk-row {
  min-width: 0;
}
</style>
