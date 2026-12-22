<script setup lang="ts">
/**
 * Tabs with an animated panel.
 *
 * Two skins from `@azurekiln/webui`: `line` (underline indicator, the default
 * for page sections, `.ak-tabs` / `.ak-tab`) and `segmented` (pill track, for
 * compact filters, `.ak-segmented`). Panels are rendered from the
 * `panel-<value>` slot and crossfaded with `<Transition name="ak-tab-fade">`.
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
  () =>
    props.tabs.find((tab) => tab.value === props.value && !tab.disabled) ??
    props.tabs.find((tab) => tab.value === props.value),
);

const disabledHints = computed(() =>
  props.tabs
    .filter((tab) => tab.disabled && tab.hint)
    .map((tab) => tab.hint)
    .join(" "),
);

const isSegmented = computed(() => props.variant === "segmented");

function select(tab: TabItem) {
  if (tab.disabled || tab.value === props.value) return;
  emit("update:value", tab.value);
}
</script>

<template>
  <div class="ak-tabs-root">
    <div
      :class="isSegmented ? 'ak-segmented' : 'ak-tabs'"
      :style="isSegmented ? { '--ak-tabs-count': tabs.length } : undefined"
      role="tablist"
      :aria-label="ariaLabel"
    >
      <button
        v-for="tab in tabs"
        :key="tab.value"
        :class="{
          'ak-tab': !isSegmented,
          'is-active': tab.value === value,
        }"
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
        <span v-if="tab.count != null" class="ak-tab-count">{{ tab.count }}</span>
      </button>
    </div>

    <p v-if="disabledHints" class="ak-small ak-muted">{{ disabledHints }}</p>

    <div class="ak-tabs-panel" role="tabpanel" :id="`tabpanel-${value}`">
      <Transition name="ak-tab-fade" mode="out-in">
        <div :key="value" class="ak-tabs-panel-inner">
          <slot :name="`panel-${value}`" :tab="activeTab">
            <slot />
          </slot>
        </div>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.ak-tabs-root {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
  min-width: 0;
}

.ak-tabs-panel {
  min-width: 0;
}

.ak-tabs-panel-inner {
  min-width: 0;
}

.ak-segmented.ak-segmented {
  display: flex;
}
</style>
