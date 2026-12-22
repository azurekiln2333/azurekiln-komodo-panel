<script setup lang="ts">
/**
 * Interactive multi-series SVG line chart.
 *
 * Powers the Global `/stats` page and the Server historical charts. Written
 * against a fixed `viewBox` so it scales without measuring the container
 * (no ResizeObserver, no layout thrash) and the tooltip position is derived
 * from the same normalised coordinate as the drawn points.
 *
 * The crosshair snaps to the nearest sampled X bucket; the tooltip lists
 * series sorted by value, busiest first, and drops zero/undefined readings so
 * a server that was down does not read as "0%".
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";

export interface LineChartSeries {
  /** Series name shown in the legend and tooltip. */
  name: string;
  /** CSS colour; semantic tokens by preference. */
  color: string;
  /** One value per x-axis point; `null` leaves a gap. */
  values: Array<number | null>;
}

export interface LineChartProps {
  /** Shared x-axis positions (epoch millis). */
  times: number[];
  series: LineChartSeries[];
  /** Unit suffix for values, e.g. "%", "GB/s". */
  unit?: string;
  /** Fixed Y maximum; otherwise derived from the data with headroom. */
  yMax?: number;
  /** Chart height in CSS pixels. */
  height?: number;
  /** Number of horizontal gridlines (including 0 and max). */
  yTicks?: number;
  /** Number of labelled X ticks. */
  xTicks?: number;
  /** Format a timestamp for the axis; defaults to HH:MM in local time. */
  formatTime?: (ts: number, spanMs: number) => string;
  /** Accessible name / empty-state text. */
  title?: string;
}

const props = withDefaults(defineProps<LineChartProps>(), {
  unit: "",
  height: 220,
  yTicks: 4,
  xTicks: 5,
});

const { t } = useI18n();

/* Normalised plot area inside the viewBox. */
const VIEW_W = 640;
const VIEW_H = 260;
const PAD = { left: 44, right: 12, top: 12, bottom: 26 };

const PLOT_W = VIEW_W - PAD.left - PAD.right;
const PLOT_H = VIEW_H - PAD.top - PAD.bottom;

const hovered = ref<number | null>(null);
/** Series hidden by clicking its legend entry. */
const hidden = ref<Set<number>>(new Set());

const visibleSeries = computed(() =>
  props.series
    .map((item, index) => ({ item, index }))
    .filter(({ index }) => !hidden.value.has(index)),
);

const dataMax = computed(() => {
  let max = 0;
  for (const { item } of visibleSeries.value) {
    for (const value of item.values) {
      if (value != null && Number.isFinite(value) && value > max) max = value;
    }
  }
  return max;
});

const yMaxValue = computed(() => {
  if (props.yMax != null && props.yMax > 0) return props.yMax;
  const max = dataMax.value;
  if (max <= 0) return 1;
  // Round up to a readable step so gridline labels are not 37.4183%.
  const magnitude = 10 ** Math.floor(Math.log10(max));
  const step = magnitude / 2;
  return Math.ceil(max / step) * step;
});

const xMin = computed(() => (props.times.length ? props.times[0] : 0));
const xMax = computed(() =>
  props.times.length ? props.times[props.times.length - 1] : 0,
);

const spanMs = computed(() => Math.max(1, xMax.value - xMin.value));

function xAt(index: number): number {
  if (props.times.length <= 1) return PAD.left + PLOT_W / 2;
  return PAD.left + (index / (props.times.length - 1)) * PLOT_W;
}

function yAt(value: number): number {
  const clamped = Math.max(0, Math.min(value, yMaxValue.value));
  return PAD.top + PLOT_H - (clamped / yMaxValue.value) * PLOT_H;
}

const yGridlines = computed(() => {
  const count = Math.max(1, props.yTicks);
  return Array.from({ length: count + 1 }, (_, i) => {
    const value = (yMaxValue.value * i) / count;
    return { value, y: yAt(value) };
  });
});

const xLabels = computed(() => {
  if (!props.times.length) return [];
  const count = Math.max(2, Math.min(props.xTicks, props.times.length));
  const format = props.formatTime ?? defaultFormatTime;
  return Array.from({ length: count }, (_, i) => {
    const index =
      count === 1 ? 0 : Math.round((i / (count - 1)) * (props.times.length - 1));
    return {
      index,
      x: xAt(index),
      text: format(props.times[index], spanMs.value),
    };
  });
});

function defaultFormatTime(ts: number, span: number): string {
  const date = new Date(ts);
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  if (span < 2 * 60 * 60 * 1000) return `${hh}:${mm}`;
  return `${date.getMonth() + 1}/${date.getDate()} ${hh}:${mm}`;
}

function formatValue(value: number): string {
  if (!Number.isFinite(value)) return "—";
  if (value === 0) return `0${props.unit}`;
  if (Math.abs(value) >= 100) return `${value.toFixed(0)}${props.unit}`;
  if (Math.abs(value) >= 10) return `${value.toFixed(1)}${props.unit}`;
  return `${value.toFixed(2)}${props.unit}`;
}

/** Path for one series; a null value breaks the line into a segment. */
function pathFor(values: Array<number | null>): string {
  let path = "";
  let penDown = false;
  values.forEach((value, index) => {
    if (value == null || !Number.isFinite(value)) {
      penDown = false;
      return;
    }
    const x = xAt(index).toFixed(2);
    const y = yAt(value).toFixed(2);
    path += penDown ? ` L${x} ${y}` : ` M${x} ${y}`;
    penDown = true;
  });
  return path.trim();
}

const plotted = computed(() =>
  visibleSeries.value.map(({ item, index }) => ({
    name: item.name,
    color: item.color,
    index,
    path: pathFor(item.values),
  })),
);

/* ---- hover ---- */

function nearestIndex(clientX: number, rect: DOMRect): number {
  if (!props.times.length) return 0;
  const ratio = (clientX - rect.left) / Math.max(1, rect.width);
  const x = PAD.left + ratio * (VIEW_W - PAD.left - PAD.right);
  const index = Math.round(((x - PAD.left) / PLOT_W) * (props.times.length - 1));
  return Math.max(0, Math.min(props.times.length - 1, index));
}

function onMove(event: PointerEvent) {
  if (!props.times.length) return;
  const target = event.currentTarget as SVGElement;
  hovered.value = nearestIndex(event.clientX, target.getBoundingClientRect());
}

function onLeave() {
  hovered.value = null;
}

const hoverX = computed(() =>
  hovered.value == null ? 0 : xAt(hovered.value),
);

/** Tooltip rows sorted busiest-first, zero/blank readings dropped. */
const tooltipRows = computed(() => {
  if (hovered.value == null) return [];
  return visibleSeries.value
    .map(({ item, index }) => ({
      name: item.name,
      color: item.color,
      index,
      value: item.values[hovered.value!],
    }))
    .filter((row) => row.value != null && Number.isFinite(row.value))
    .sort((a, b) => (b.value as number) - (a.value as number));
});

const tooltipTime = computed(() => {
  if (hovered.value == null) return "";
  const format = props.formatTime ?? defaultFormatTime;
  return format(props.times[hovered.value], spanMs.value);
});

/** Tooltip anchor as a percentage of the box, clamped inside its edges. */
const tooltipLeft = computed(() => {
  if (hovered.value == null) return 0;
  return Math.max(0, Math.min(78, (hoverX.value / VIEW_W) * 100));
});

function toggleSeries(index: number) {
  const next = new Set(hidden.value);
  if (next.has(index)) next.delete(index);
  else if (next.size + 1 < props.series.length) next.add(index);
  hidden.value = next;
}

const isEmpty = computed(
  () =>
    props.times.length === 0 ||
    visibleSeries.value.every(({ item }) =>
      item.values.every((value) => value == null),
    ),
);

const hasHover = computed(() => hovered.value != null && tooltipRows.value.length > 0);
</script>

<template>
  <div class="ak-line-chart">
    <div
      v-if="isEmpty"
      class="ak-chart-empty"
      role="status"
    >
      {{ title ? `${title}: ` : "" }}{{ t("common.noData") }}
    </div>

    <div v-else class="ak-line-svg-wrap" :style="{ height: `${height}px` }">
      <svg
        :viewBox="`0 0 ${VIEW_W} ${VIEW_H}`"
        preserveAspectRatio="none"
        role="img"
        :aria-label="title ?? t('common.chart')"
        @pointermove="onMove"
        @pointerleave="onLeave"
      >
        <!-- gridlines + Y labels -->
        <g>
          <template v-for="line in yGridlines" :key="`y-${line.value}`">
            <line
              class="ak-line-grid"
              :x1="PAD.left"
              :x2="VIEW_W - PAD.right"
              :y1="line.y"
              :y2="line.y"
            />
            <text
              class="ak-line-axis-label"
              :x="PAD.left - 6"
              :y="line.y + 4"
              text-anchor="end"
            >
              {{ formatValue(line.value) }}
            </text>
          </template>
        </g>

        <!-- X labels -->
        <g>
          <text
            v-for="label in xLabels"
            :key="`x-${label.index}`"
            class="ak-line-axis-label"
            :x="label.x"
            :y="VIEW_H - 6"
            :text-anchor="label.index === 0 ? 'start' : label.index === times.length - 1 ? 'end' : 'middle'"
          >
            {{ label.text }}
          </text>
        </g>

        <!-- series lines -->
        <g>
          <path
            v-for="line in plotted"
            :key="`line-${line.index}`"
            class="ak-line-path"
            :d="line.path"
            :stroke="line.color"
            :opacity="hovered != null ? 1 : 0.95"
          />
        </g>

        <!-- crosshair + dots -->
        <g v-if="hasHover">
          <line
            class="ak-line-crosshair"
            :x1="hoverX"
            :x2="hoverX"
            :y1="PAD.top"
            :y2="PAD.top + PLOT_H"
          />
          <circle
            v-for="row in tooltipRows"
            :key="`dot-${row.index}`"
            class="ak-line-dot"
            :cx="hoverX"
            :cy="yAt(row.value as number)"
            r="3.5"
            :fill="row.color"
          />
        </g>
      </svg>

      <div
        v-if="hasHover"
        class="ak-line-tooltip"
        :style="{ left: `${tooltipLeft}%`, top: '6px' }"
      >
        <div class="ak-line-tooltip-time">{{ tooltipTime }}</div>
        <div v-for="row in tooltipRows" :key="`tt-${row.index}`" class="ak-line-tooltip-row">
          <span class="ak-swatch" :style="{ background: row.color }" />
          <span class="tt-name">{{ row.name }}</span>
          <span class="tt-val">{{ formatValue(row.value as number) }}</span>
        </div>
      </div>
    </div>

    <ul v-if="series.length > 1" class="ak-line-legend">
      <li v-for="(item, index) in series" :key="`legend-${index}`">
        <button
          type="button"
          :class="{ 'is-dimmed': hidden.has(index) }"
          :aria-pressed="!hidden.has(index)"
          @click="toggleSeries(index)"
        >
          <span class="ak-swatch" :style="{ background: item.color }" />
          {{ item.name }}
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
/* Tooltip row cells: the name grows and clips, the value keeps its width. */
.tt-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tt-val {
  flex: none;
  font-variant-numeric: tabular-nums;
}
</style>
