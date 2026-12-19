<script setup lang="ts">
/**
 * RAM badge: total memory, with the used / available / cache breakdown and
 * the usage bar on hover.
 *
 * Mirrors `Info.Memory` from
 * `komodo-main/ui/src/resources/server/index.tsx` plus
 * `stats/current/ram.tsx` for the popover: `mem_used_gb` excludes the
 * reclaimable ZFS ARC, so "available" is what the kernel can hand out
 * without swapping.
 */
import { computed, ref } from "vue";
import { MemoryStick } from "lucide-vue-next";
import { StatBar } from "@/ui";
import { useI18n } from "@/i18n";
import { usagePercent } from "@/lib/stats";
import { useServerStats, useServerThresholds } from "../hooks";
import { tr } from "../labels";

const props = defineProps<{ id: string }>();

const { t } = useI18n();

const stats = useServerStats(() => props.id);
const thresholds = useServerThresholds(() => props.id);

const usedGb = computed(() => stats.value?.mem_used_gb);
const totalGb = computed(() => stats.value?.mem_total_gb);
const zfsArcGb = computed(() => stats.value?.mem_zfs_arc_gb ?? 0);
const buffCacheGb = computed(() => stats.value?.mem_buff_cache_gb ?? 0);

const percent = computed(() => usagePercent(usedGb.value, totalGb.value));

const freeGb = computed(() => {
  if (usedGb.value === undefined || totalGb.value === undefined) return undefined;
  return Math.max(0, totalGb.value - usedGb.value);
});

const open = ref(false);

const label = computed(() =>
  totalGb.value === undefined
    ? tr("common.unknown")
    : `${totalGb.value.toFixed(2)} GB`,
);

const detail = computed(() => {
  if (usedGb.value === undefined || totalGb.value === undefined) return undefined;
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
    <MemoryStick :size="14" aria-hidden="true" />
    <span>{{ label }}</span>

    <span v-if="open" class="server-info-pop" role="tooltip">
      <StatBar
        :label="t('stats.memory')"
        :percent="percent"
        :sub="detail"
        :warn-at="thresholds.memWarning"
        :danger-at="thresholds.memCritical"
      />
      <dl class="server-info-rows">
        <div>
          <dt>{{ t("stats.current") }}</dt>
          <dd>{{ freeGb === undefined ? "—" : `${freeGb.toFixed(1)} GB` }}</dd>
        </div>
        <div v-if="zfsArcGb > 0">
          <dt>ZFS ARC</dt>
          <dd>{{ zfsArcGb.toFixed(1) }} GB</dd>
        </div>
        <div v-if="buffCacheGb > 0">
          <dt>{{ t("docker.stats") }}</dt>
          <dd>{{ buffCacheGb.toFixed(1) }} GB</dd>
        </div>
      </dl>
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
  width: 240px;
  padding: 10px;
  background: var(--panel);
  border: 1px solid var(--border-strong);
  border-radius: 8px;
}

.server-info-rows {
  display: grid;
  gap: 4px;
  margin: 0;
  font-size: 11px;
}

.server-info-rows div {
  display: flex;
  justify-content: space-between;
  gap: 8px;
}

.server-info-rows dt {
  color: var(--muted);
}

.server-info-rows dd {
  margin: 0;
  font-variant-numeric: tabular-nums;
}
</style>
