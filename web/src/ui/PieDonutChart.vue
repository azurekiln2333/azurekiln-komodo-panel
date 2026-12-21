<script setup lang="ts">
/**
 * Interactive SVG donut for the Dashboard summary cards.
 *
 * Hand-rolled on a single `viewBox="0 0 100 100"` circle with
 * `stroke-dasharray`, so there is no charting dependency: the whole component
 * is a few dozen lines of maths and one reactive `hovered` index.
 *
 * Interaction: hovering a segment (or its legend row) thickens it and dims the
 * rest. Clicking a segment or legend row emits `select` so the caller can
 * navigate to the matching resource list.
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";

export interface DonutItem {
  label: string;
  value: number;
  /** Any CSS colour; semantic tokens by preference. */
  color: string;
  /** Optional navigation payload forwarded on `select`. */
  key?: string;
  href?: string;
}

export interface DonutProps {
  items: DonutItem[];
  /** Text under the centre total. */
  centerLabel?: string;
  /** Show the legend beside the ring. */
  showLegend?: boolean;
  /** Ring thickness in viewBox units (circle r = 41). */
  thickness?: number;
  /** Emitted when a segment with an id is activated. */
  selectable?: boolean;
}

const props = withDefaults(defineProps<DonutProps>(), {
  showLegend: true,
  thickness: 8,
  selectable: true,
});

const emit = defineEmits<{
  (e: "select", item: DonutItem, index: number): void;
}>();

const { t } = useI18n();

const hovered = ref<number | null>(null);

/**
 * Circle geometry: a slim r = 41 ring at 8 units of stroke reads as a sleek
 * hairline gauge instead of a chunky donut. Hovering adds only 2 units, so the
 * widest stroke is 10 — `41 + 10 / 2 = 46 < 50`, which keeps every segment
 * comfortably inside `viewBox="0 0 100 100"` even though `.donut svg` clips.
 */
const RADIUS = 41;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Extra stroke width when a segment is hovered or focused. */
const HOVER_GROWTH = 2;

const total = computed(() =>
  props.items.reduce((sum, item) => sum + (Number.isFinite(item.value) ? item.value : 0), 0),
);

/** Segments with pre-computed dash offsets, skipping zero values. */
const segments = computed(() => {
  let offset = 0;
  return props.items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => Number.isFinite(item.value) && item.value > 0)
    .map(({ item, index }) => {
      const fraction = total.value > 0 ? item.value / total.value : 0;
      const length = fraction * CIRCUMFERENCE;
      const segment = {
        item,
        index,
        dasharray: `${Math.max(length - 1.5, 0)} ${CIRCUMFERENCE}`,
        dashoffset: -offset,
        percent: fraction * 100,
      };
      offset += length;
      return segment;
    });
});

const isEmpty = computed(() => segments.value.length === 0);

function percentOf(value: number): string {
  if (total.value <= 0) return "0%";
  return `${Math.round((value / total.value) * 100)}%`;
}

function onSelect(item: DonutItem, index: number) {
  if (!props.selectable) return;
  emit("select", item, index);
}

function onKey(event: KeyboardEvent, item: DonutItem, index: number) {
  if (event.key !== "Enter" && event.key !== " ") return;
  event.preventDefault();
  onSelect(item, index);
}
</script>

<template>
  <div class="ak-donut">
    <div class="ak-donut-svg-wrap">
      <svg viewBox="0 0 100 100" role="img" :aria-label="centerLabel ?? t('common.summary')">
        <circle
          class="ak-donut-track"
          cx="50"
          cy="50"
          :r="RADIUS"
          :stroke-width="isEmpty ? thickness : 0"
        />
        <circle
          v-for="segment in segments"
          :key="segment.item.label"
          class="ak-donut-seg"
          :class="{ 'is-active': hovered === segment.index }"
          cx="50"
          cy="50"
          :r="RADIUS"
          :stroke="segment.item.color"
          :stroke-width="hovered === segment.index ? thickness + HOVER_GROWTH : thickness"
          :stroke-dasharray="segment.dasharray"
          :stroke-dashoffset="segment.dashoffset"
          stroke-linecap="butt"
          transform="rotate(-90 50 50)"
          :opacity="hovered != null && hovered !== segment.index ? 0.45 : 1"
          tabindex="0"
          role="button"
          :aria-label="`${segment.item.label}: ${segment.item.value} (${percentOf(segment.item.value)})`"
          @mouseenter="hovered = segment.index"
          @mouseleave="hovered = null"
          @focus="hovered = segment.index"
          @blur="hovered = null"
          @click="onSelect(segment.item, segment.index)"
          @keydown="onKey($event, segment.item, segment.index)"
        />
      </svg>

      <div class="ak-donut-center">
        <div class="ak-donut-total">{{ total }}</div>
        <div v-if="centerLabel" class="ak-donut-label">{{ centerLabel }}</div>
      </div>
    </div>

    <ul v-if="showLegend && !isEmpty" class="ak-donut-legend">
      <li v-for="segment in segments" :key="`legend-${segment.item.label}`">
        <button
          type="button"
          :style="{ '--ak-seg-color': segment.item.color }"
          @mouseenter="hovered = segment.index"
          @mouseleave="hovered = null"
          @focus="hovered = segment.index"
          @blur="hovered = null"
          @click="onSelect(segment.item, segment.index)"
        >
          <span class="ak-swatch" />
          <span class="ak-donut-legend-label">{{ segment.item.label }}</span>
          <span class="ak-donut-legend-val">{{ segment.item.value }}</span>
          <span class="ak-donut-legend-pct">{{ percentOf(segment.item.value) }}</span>
        </button>
      </li>
    </ul>

    <p v-else-if="showLegend && isEmpty" class="ak-chart-empty ak-small">
      {{ t("common.noResults") }}
    </p>
  </div>
</template>

<style scoped>
.ak-donut {
  grid-template-columns: minmax(76px, 92px) minmax(0, 1fr);
  gap: 14px;
  container-type: inline-size;
}

.ak-donut svg {
  overflow: hidden;
}

.ak-donut-total {
  font-size: 18px;
}

@container (max-width: 240px) {
  .ak-donut {
    grid-template-columns: minmax(0, 1fr);
    justify-items: center;
  }

  .ak-donut-svg-wrap {
    max-width: 120px;
  }

  .ak-donut-legend {
    width: 100%;
  }
}
</style>
