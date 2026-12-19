<script setup lang="ts">
/**
 * One Dashboard summary card: an interactive `PieDonutChart` of a resource
 * type's health breakdown, with click-through to that resource's list.
 *
 * `items` mirror Komodo's per-type `Get*Summary` responses (built in
 * `DashboardRecents.vue` / `DashboardTables.vue`), so a card never invents
 * a bucket Core does not report.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { PieDonutChart, type DonutItem } from "@/ui";

export interface SummaryItem {
  /** Already-translated bucket label ("Running", "Stopped", ...). */
  label: string;
  value: number;
  /** Semantic colour: a chart token, so both themes stay legible. */
  color: string;
}

const props = withDefaults(
  defineProps<{
    /** Plural card title, e.g. "Servers". */
    name: string;
    /** Resource list route the card links to. */
    to: string;
    items: SummaryItem[];
    /** Falsy buckets are dropped (Core reports 0 for every bucket). */
    hideEmpty?: boolean;
  }>(),
  { hideEmpty: true },
);

const { t } = useI18n();

const visible = computed<SummaryItem[]>(() =>
  props.hideEmpty ? props.items.filter((item) => item.value > 0) : props.items,
);

const total = computed(() =>
  props.items.reduce((sum, item) => sum + (item.value || 0), 0),
);

/** The donut wants its own shape; the caller keeps the full payload. */
const donutItems = computed<DonutItem[]>(() =>
  visible.value.map((item) => ({
    label: item.label,
    value: item.value,
    color: item.color,
  })),
);
</script>

<template>
  <RouterLink
    :to="to"
    class="dashboard-summary__card"
    :aria-label="name"
  >
    <header class="dashboard-summary__head">
      <slot name="icon" />
      <span class="dashboard-summary__name">{{ name }}</span>
      <span class="dashboard-summary__total">{{ total }}</span>
    </header>

    <PieDonutChart
      :items="donutItems"
      :center-label="t('dashboard.total')"
      :selectable="false"
      class="dashboard-summary__chart"
    />
  </RouterLink>
</template>

<style scoped>
.dashboard-summary__card {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: 12px;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  padding: 16px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--panel);
  color: inherit;
  text-decoration: none;
  container-type: inline-size;
  transition:
    border-color 140ms ease,
    background 140ms ease;
}

.dashboard-summary__card:hover {
  border-color: var(--border-strong);
  background: var(--panel-2);
}

.dashboard-summary__head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  color: var(--text);
  font-size: 13px;
  font-weight: 650;
}

.dashboard-summary__name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dashboard-summary__total {
  margin-left: auto;
  color: var(--muted);
  font-family: var(--mono);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}

.dashboard-summary__chart {
  min-width: 0;
}

@media (prefers-reduced-motion: reduce) {
  .dashboard-summary__card {
    transition: none;
  }
}
</style>
