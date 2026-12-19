<script setup lang="ts">
/**
 * CPU core-count badge with the live CPU usage bar on hover/focus.
 *
 * Mirrors `Info.Cpu` from `komodo-main/ui/src/resources/server/index.tsx`:
 * the badge itself shows the physical core count from `GetSystemInformation`
 * (gated on the Server answering), and the popover renders the same
 * `StatBar` the Current stats section uses, driven by that Server's own
 * thresholds.
 */
import { computed, ref } from "vue";
import { Cpu } from "lucide-vue-next";
import { StatBar } from "@/ui";
import { useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import {
  useIsServerAvailable,
  useServerStats,
  useServerThresholds,
} from "../hooks";
import { tr } from "../labels";

const props = defineProps<{ id: string }>();

const { t } = useI18n();

const available = useIsServerAvailable(() => props.id);

const systemInfo = useRead(
  "GetSystemInformation",
  () => ({ server: props.id }),
  { enabled: () => available.value },
);

const cores = computed(
  () =>
    systemInfo.data.value?.core_count ||
    systemInfo.data.value?.logical_core_count ||
    0,
);

const stats = useServerStats(() => props.id);
const thresholds = useServerThresholds(() => props.id);

const open = ref(false);

const coreLabel = computed(() => {
  if (!cores.value) return tr("common.unknown");
  return tr("docker.coreCountValue", {
    physical: cores.value,
    logical: systemInfo.data.value?.logical_core_count ?? cores.value,
  });
});
</script>

<template>
  <span
    class="server-info-badge"
    tabindex="0"
    :aria-label="coreLabel"
    @mouseenter="open = true"
    @mouseleave="open = false"
    @focusin="open = true"
    @focusout="open = false"
  >
    <Cpu :size="14" aria-hidden="true" />
    <span>{{ coreLabel }}</span>

    <span v-if="open" class="server-info-pop" role="tooltip">
      <StatBar
        :label="t('stats.cpu')"
        :percent="stats?.cpu_perc"
        :warn-at="thresholds.cpuWarning"
        :danger-at="thresholds.cpuCritical"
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
  width: 220px;
  padding: 10px;
  background: var(--panel);
  border: 1px solid var(--border-strong);
  border-radius: 8px;
}
</style>
