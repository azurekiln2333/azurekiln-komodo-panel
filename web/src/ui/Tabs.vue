<script setup lang="ts">
/**
 * Tabs with an animated panel.
 *
 * Two skins: `line` (underline indicator, the default for page sections) and
 * `segmented` (pill track, for compact filters). Panels are rendered from the
 * `panel-<value>` slot and crossfaded with `<Transition name="tab-fade">`.
 *
 * The selected value is controlled: the parent owns `v-model:value`, so a
 * remembered "last tab" (`useSettingsView`, `useTabsView`) can drive it.
 */
import { computed } from "vue";

export interface TabItem {
  value: string;
  label: string;
  /** Optional count badge. */
  count?: number;
  disabled?: boolean;
  /** Short reason shown as a tooltip when the tab is disabled. */
  hint?: string;
}

const props = withDefaults(
  defineProps<{
    tabs: TabItem[];
    value: string;
    variant?: "line" | "segmented";
    /** Stretch buttons to equal width (segmented only). */
    full?: boolean;
    ariaLabel?: string;
  }>(),
  { variant: "line", full: false },
);

const emit = defineEmits<{
  (e: "update:value", value: string): void;
}>();

const activeTab = computed(
  () => props.tabs.find((tab) => tab.value === props.value && !tab.disabled) ?? props.tabs.find((tab) => tab.value === props.value),
);

const disabledHints = computed(() =>
  props.tabs
    .filter((tab) => tab.disabled && tab.hint)
    .map((tab) => tab.hint)
    .join(" "),
);

function select(tab: TabItem) {
  if (tab.disabled || tab.value === props.value) return;
  emit("update:value", tab.value);
}
</script>

<template>
  <div class="tabs">
    <div
      class="tabs-bar"
      :class="{ 'is-segmented': variant === 'segmented', full: full && variant === 'segmented' }"
      role="tablist"
      :aria-label="ariaLabel"
    >
      <button
        v-for="tab in tabs"
        :key="tab.value"
        class="tab"
        :class="{ active: tab.value === value }"
        type="button"
        role="tab"
        :aria-selected="tab.value === value"
        :aria-controls="`tabpanel-${tab.value}`"
        :disabled="tab.disabled"
        :title="tab.disabled ? tab.hint : undefined"
        @click="select(tab)"
      >
        <slot :name="`tab-icon-${tab.value}`" />
        <span>{{ tab.label }}</span>
        <span v-if="tab.count != null" class="tab-count">{{ tab.count }}</span>
      </button>
    </div>

    <p v-if="disabledHints" class="small muted">{{ disabledHints }}</p>

    <div
      class="tabs-panel"
      role="tabpanel"
      :id="`tabpanel-${value}`"
    >
      <Transition name="tab-fade" mode="out-in">
        <div :key="value" class="tabs-panel-inner">
          <slot :name="`panel-${value}`" :tab="activeTab">
            <slot />
          </slot>
        </div>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.tabs-panel-inner {
  min-width: 0;
}

.tabs-bar.full {
  display: flex;
}

.tabs-bar.full .tab {
  flex: 1;
  justify-content: center;
}
</style>
