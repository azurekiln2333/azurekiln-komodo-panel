<script setup lang="ts">
/**
 * One utilisation cell of the Servers stats table: the formatted percentage
 * and a compact inline bar underneath, both coloured by the Server's own
 * alert thresholds (`tone`). The bar never exceeds its track, so a Core
 * readout above 100% (a burst CPU sample) still renders inside the column.
 */
import { computed } from "vue";

const props = defineProps<{
  /** 0-100; `undefined` renders the cell as an em dash. */
  percent?: number;
  tone: "ok" | "warn" | "danger" | "none";
  /** Screen-reader name of the bar (`CPU`, `Memory`, …). */
  label: string;
}>();

const clamped = computed(() =>
  props.percent === undefined
    ? undefined
    : Math.min(100, Math.max(0, props.percent)),
);

const width = computed(() =>
  clamped.value === undefined ? "0%" : `${clamped.value}%`,
);
</script>

<template>
  <div class="stat-cell">
    <template v-if="percent !== undefined">
      <span class="stat-value" :class="tone">{{ percent.toFixed(1) }}%</span>
      <div
        class="stat-track"
        :class="tone"
        role="progressbar"
        :aria-valuenow="Math.round(clamped!)"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-label="label"
      >
        <i :style="{ width }" />
      </div>
    </template>
    <span v-else class="ak-muted">—</span>
  </div>
</template>

<style scoped>
.stat-cell {
  display: inline-flex;
  flex-direction: column;
  gap: 4px;
  min-width: 96px;
  max-width: 140px;
}

.stat-value {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  line-height: 1.1;
}

.stat-value.ok {
  color: var(--ok);
}

.stat-value.warn {
  color: var(--warn);
}

.stat-value.danger {
  color: var(--danger);
}

.stat-track {
  width: 100%;
  height: 4px;
  overflow: hidden;
  border-radius: var(--radius-xs);
  background: var(--panel-3);
}

.stat-track > i {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--accent);
  transition: width 160ms ease;
}

.stat-track.ok > i {
  background: var(--ok);
}

.stat-track.warn > i {
  background: var(--warn);
}

.stat-track.danger > i {
  background: var(--danger);
}

@media (prefers-reduced-motion: reduce) {
  .stat-track > i {
    transition: none;
  }
}
</style>
