<script setup lang="ts">
/**
 * Disk badge: combined capacity, with the per-mount breakdown on hover.
 *
 * Mirrors `Info.Disk` from `komodo-main/ui/src/resources/server/index.tsx`
 * and reuses `ServerDiskUsage`'s summary maths (combined used / total,
 * coloured by the Server's own disk thresholds), so the badge and the
 * Stats tab never disagree.
 */
import { computed, ref } from "vue";
import { HardDrive } from "@/ui/ak-icons";
import { StatBar } from "@/ui";
import { useI18n } from "@/i18n";
import { fmtPercent } from "@/lib/formatting";
import { usagePercent } from "@/lib/stats";
import { useServerStats, useServerThresholds } from "../hooks";
import { tr } from "../labels";

const props = defineProps<{ id: string }>();

const { t } = useI18n();

const stats = useServerStats(() => props.id);
const thresholds = useServerThresholds(() => props.id);

const disks = computed(() => stats.value?.disks ?? []);

const usedGb = computed(() =>
  disks.value.reduce((sum, disk) => sum + (disk.used_gb || 0), 0),
);

const totalGb = computed(() =>
  disks.value.reduce((sum, disk) => sum + (disk.total_gb || 0), 0),
);

const percent = computed(() => usagePercent(usedGb.value, totalGb.value));

const open = ref(false);

const label = computed(() =>
  totalGb.value ? `${totalGb.value.toFixed(2)} GB` : tr("common.unknown"),
);

const detail = computed(() => {
  if (!totalGb.value) return undefined;
  return t("stats.inUse", {
    used: `${usedGb.value.toFixed(1)} GB`,
    total: `${totalGb.value.toFixed(1)} GB`,
  });
});
</script>

<template>
  <span
    class="server-info-badge"
    tabindex="0"
    @mouseenter="open = true"
    @mouseleave="open = false"
    @focusin="open = true"
    @focusout="open = false"
  >
    <HardDrive :size="14" aria-hidden="true" />
    <span>{{ label }}</span>

    <span v-if="open" class="server-info-pop" role="tooltip">
      <StatBar
        :label="t('stats.disk')"
        :percent="percent"
        :sub="detail"
        :warn-at="thresholds.diskWarning"
        :danger-at="thresholds.diskCritical"
      />

      <ul v-if="disks.length" class="server-info-disks">
        <li v-for="disk in disks" :key="disk.mount">
          <span class="ak-mono mount">{{ disk.mount }}</span>
          <span class="ak-muted">
            {{ fmtPercent(usagePercent(disk.used_gb, disk.total_gb), 1) }}
          </span>
        </li>
      </ul>
      <p v-else class="ak-muted ak-small">{{ t("common.empty") }}</p>
    </span>
  </span>
</template>

<style scoped>
.server-info-badge {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  outline: none;
}

.server-info-pop {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 35;
  display: grid;
  gap: 8px;
  width: 260px;
  padding: 10px;
  background: var(--panel);
  border: 1px solid var(--border-strong);
  border-radius: 8px;
}

.server-info-disks {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 11px;
}

.server-info-disks li {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}

.mount {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--mono);
}
</style>
