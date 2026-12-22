<script lang="ts">
/**
 * The default component, also exported under its own name: the pages use
 * both `import X from` and `import { X } from`.
 */
export { default as ResourceSelector } from "./ResourceSelector.vue";
</script>

<script setup lang="ts">
/**
 * Single resource picker backed by Core's server-side term search
 * (`resourceSelectorParams`, `SELECTOR_LIMIT`), so it never pulls the whole
 * resource list. Ported from `komodo-main/ui/src/resources/selector.tsx`.
 *
 * The picker opens a searchable popover; picking emits both `select` and
 * `update:selected` so it works with either binding style.
 */
import { computed, ref, watch } from "vue";
import { ChevronDown, X } from "@/ui/ak-icons";
import { Types } from "@/api/komodo-client";
import type { UsableResource } from "@/lib/targets";
import { resourceSelectorParams, SELECTOR_LIMIT } from "@/lib/resource-options";
import { useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import ResourceIcon from "./ResourceIcon.vue";

const props = withDefaults(
  defineProps<{
    type: UsableResource;
    selected: string | undefined;
    templates?: Types.TemplatesQueryBehavior;
    disabled?: boolean;
    placeholder?: string;
    state?: unknown;
    excludeIds?: string[];
    /** Optional label above the picker. */
    label?: string;
    clearable?: boolean;
  }>(),
  {
    templates: Types.TemplatesQueryBehavior.Exclude,
    disabled: false,
    clearable: true,
  },
);

const emit = defineEmits<{
  (e: "select", id: string): void;
  (e: "update:selected", id: string): void;
}>();

const { t } = useI18n();

const open = ref(false);
const search = ref("");
const activeIndex = ref(0);

const terms = computed(() =>
  search.value
    .split(" ")
    .map((item) => item.trim())
    .filter((item) => !!item),
);

// Server-side term search: Core filters by the query's `terms`.
const params = computed(() =>
  resourceSelectorParams(
    props.type,
    { templates: props.templates, terms: terms.value },
    { state: props.state, excludeIds: props.excludeIds },
  ),
);

const { data, isPending } = useRead(
  `List${props.type}s` as never,
  params as never,
  { placeholderData: "keepPrevious" },
);

const resources = computed<Types.ResourceListItem<unknown>[]>(() => {
  const list = (data.value as Types.ResourceListItem<unknown>[] | undefined) ?? [];
  return list
    .filter(
      (resource) =>
        (!props.state ||
          (resource.info as { state?: unknown } | undefined)?.state ===
            props.state) &&
        (!props.excludeIds ||
          resource.id === props.selected ||
          !props.excludeIds.includes(resource.id)),
    )
    .slice(0, SELECTOR_LIMIT);
});

const selectedResource = computed(() =>
  resources.value.find((resource) => resource.id === props.selected),
);

const displayName = computed(
  () =>
    selectedResource.value?.name ??
    props.selected ??
    props.placeholder ??
    t("common.selectPlaceholder"),
);

function pick(id: string) {
  emit("select", id);
  emit("update:selected", id);
  open.value = false;
  search.value = "";
}

function clear() {
  emit("select", "");
  emit("update:selected", "");
}

function onKey(event: KeyboardEvent) {
  if (event.key === "ArrowDown") {
    event.preventDefault();
    activeIndex.value = Math.min(activeIndex.value + 1, resources.value.length - 1);
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    activeIndex.value = Math.max(activeIndex.value - 1, 0);
  } else if (event.key === "Enter") {
    event.preventDefault();
    const item = resources.value[activeIndex.value];
    if (item) pick(item.id);
  } else if (event.key === "Escape") {
    open.value = false;
  }
}

watch(resources, () => {
  // Keep the highlight on the first option as the search settles.
  activeIndex.value = 0;
});

watch(open, (next) => {
  if (next) {
    search.value = "";
    activeIndex.value = 0;
  }
});
</script>

<template>
  <div class="resource-selector">
    <label v-if="label" class="ak-label">{{ label }}</label>
    <div class="resource-selector-field">
      <button
        type="button"
        class="ak-link resource-selector-btn"
        :disabled="disabled"
        :aria-expanded="open"
        :title="selected ? t('common.clear') : undefined"
        @click="open = !open"
      >
        <ResourceIcon :type="type" :id="selected" :size="15" />
        <span class="resource-selector-name">{{ displayName }}</span>
        <span v-if="selected && clearable" class="resource-selector-clear">
          <X :size="13" :aria-label="t('common.clear')" @click.stop="clear" />
        </span>
        <ChevronDown v-else :size="14" />
      </button>

      <div v-if="open" class="resource-selector-pop">
        <div class="resource-selector-search">
          <input
            v-model="search"
            class="ak-input"
            type="text"
            :placeholder="t('common.searchPlaceholder')"
            autocomplete="off"
            spellcheck="false"
            @keydown="onKey"
          />
        </div>

        <ul class="resource-selector-list">
          <li v-if="isPending && !resources.length" class="ak-muted ak-small">
            {{ t("common.loading") }}
          </li>
          <li
            v-for="(resource, index) in resources"
            :key="resource.id"
            class="resource-selector-option"
            :class="{ 'is-active': index === activeIndex }"
            @click="pick(resource.id)"
          >
            <ResourceIcon :type="type" :id="resource.id" :size="15" />
            <span>{{ resource.name }}</span>
          </li>
          <li v-if="!isPending && !resources.length" class="ak-muted ak-small">
            {{ t("common.empty") }}
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<style scoped>
.resource-selector {
  display: grid;
  gap: 4px;
  width: 100%;
  min-width: 0;
}

.resource-selector-field {
  position: relative;
  min-width: 0;
}

.resource-selector-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: var(--ak-control-h-btn, 34px);
  padding: 0 10px;
  border: 1px solid var(--ak-border-strong);
  border-radius: var(--ak-radius-sm);
  background: var(--ak-surface);
  color: var(--ak-ink);
  justify-content: flex-start;
  min-width: 0;
  text-align: left;
}

.resource-selector-name {
  flex: 1 1 auto;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: left;
}

.resource-selector-clear {
  display: inline-flex;
  align-items: center;
  flex: none;
  color: var(--ak-muted);
  cursor: pointer;
}

.resource-selector-clear:hover {
  color: var(--ak-danger);
}

.resource-selector-pop {
  position: absolute;
  z-index: 40;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  min-width: 220px;
  padding: 8px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--panel);
  box-shadow: var(--shadow-pop, 0 12px 32px rgb(15 23 42 / 18%));
}

.resource-selector-search .ak-input {
  width: 100%;
  margin-bottom: 6px;
}

.resource-selector-list {
  margin: 0;
  padding: 0;
  list-style: none;
  max-height: 260px;
  overflow: auto;
}

.resource-selector-option {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: var(--radius-xs, 4px);
  cursor: pointer;
  font-size: 13px;
}

.resource-selector-option:hover,
.resource-selector-option.is-active {
  background: var(--hover);
}
</style>
