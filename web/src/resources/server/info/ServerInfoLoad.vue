<script setup lang="ts">
/**
 * 1-minute load average badge, with the 1m / 5m / 15m bars on hover.
 *
 * Mirrors `Info.LoadAvg` from
 * `komodo-main/ui/src/resources/server/index.tsx`: `one` in the badge,
 * the three intervals in the popover, each as a percentage of the
 * Server's logical core count (unknown cores leave the bars uncoloured).
 */
import { computed, ref } from "vue";
import { Gauge } from "lucide-vue-next";
import { StatBar } from "@/ui";
import { useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { useIsServerAvailable, useServerStats } from "../hooks";
import { tr } from "../labels";

const props = defineProps<{ id: string }>();

const { t } = useI18n();

const available = useIsServerAvailable(() => props.id);
const stats = useServerStats(() => props.id);

const load = computed(() => stats.value?.load_average);

const systemInfo = useRead(
  "GetSystemInformation",
  () => ({ server: props.id }),
  { enabled: () => available.value },
);

const cores = computed(
  () =>
    systemInfo.data.value?.logical_core_count ||
    systemInfo.data.value?.core_count ||
    0,
);

/** Load as a percentage of the core count, `undefined` without cores. */
function percentOf(value: number | undefined): number | undefined {
  if (!cores.value || value === undefined) return undefined;
  return Math.min((value / cores.value) * 100, 100);
}

const one = computed(() => load.value?.one);

const intervals = computed(() => [
  { key: "1m", label: "1m", value: load.value?.one },
  { key: "5m", label: "5m", value: load.value?.five },
  { key: "15m", label: "15m", value: load.value?.fifteen },
]);

const open = ref(false);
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
    <Gauge :size="14" aria-hidden="true" />
    <span>{{ one === undefined ? tr("common.unknown") : one.toFixed(2) }}</span>

    <span v-if="open" class="server-info-pop" role="tooltip">
      <strong class="server-info-pop-title">{{ t("stats.loadAverage") }}</strong>
      <StatBar
        v-for="item in intervals"
        :key="item.key"
        :label="item.label"
        :percent="percentOf(item.value)"
        :value="item.value === undefined ? undefined : item.value.toFixed(2)"
      />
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

.server-info-pop-title {
  font-size: 12px;
  font-weight: 600;
}
</style>
