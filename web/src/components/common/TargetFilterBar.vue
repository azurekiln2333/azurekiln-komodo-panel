<script setup lang="ts">
/**
 * Filter bar for the Updates and Alerts pages.
 *
 * Filters live in the URL (`?type=&id=&operation=`), so a filtered view is a
 * shareable link and the back button works. The third filter's choices depend
 * on the selected type, which is why changing the type clears it.
 *
 * The component is URL-agnostic: the page passes the current params object and
 * a `setParams` callback, so the same bar works with Vue Router or a plain
 * `history.replaceState`.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import ListPagination from "@/ui/ListPagination.vue";
import SearchPicker from "@/ui/SearchPicker.vue";

const props = withDefaults(
  defineProps<{
    params: URLSearchParams;
    setParams: (params: URLSearchParams) => void;
    /** URL key for the third filter, e.g. "operation". */
    valueKey: string;
    valuePlaceholder?: string;
    /** Values available for the third filter, given the selected type. */
    values: string[];
    /** All resource types offered in the type picker. */
    types: string[];
    /** Resource id options for the selected type. */
    idOptions?: Array<{ value: string; label: string; sublabel?: string }>;
    page: number;
    hasNextPage: boolean;
    pageSize?: number;
  }>(),
  { valuePlaceholder: "", idOptions: () => [], pageSize: 30 },
);

const emit = defineEmits<{ (e: "update:page", page: number): void }>();

const { t } = useI18n();

const type = computed(() => props.params.get("type") ?? "");
const id = computed(() => props.params.get("id") ?? "");
const value = computed(() => props.params.get(props.valueKey) ?? "");

const typeOptions = computed(() =>
  props.types.map((item) => ({ value: item, label: item })),
);

const valueOptions = computed(() =>
  props.values.map((item) => ({ value: item, label: item })),
);

const hasFilters = computed(() => props.params.size > 0);

function update(change: (next: URLSearchParams) => void) {
  const next = new URLSearchParams(props.params.toString());
  change(next);
  props.setParams(next);
}

function setType(next: string) {
  update((params) => {
    if (next) params.set("type", next);
    else params.delete("type");
    params.delete("id");
    // The third filter's choices depend on the type.
    params.delete(props.valueKey);
  });
}

function setId(next: string) {
  update((params) => {
    if (next) params.set("id", next);
    else params.delete("id");
  });
}

function setValue(next: string) {
  update((params) => {
    if (next) params.set(props.valueKey, next);
    else params.delete(props.valueKey);
  });
}

function reset() {
  props.setParams(new URLSearchParams());
}

/** Humanise `ServerCpu` -> "Server Cpu" for the third filter's labels. */
function humanize(text: string): string {
  return text
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .trim();
}
</script>

<template>
  <div class="target-filter-bar">
    <SearchPicker
      :options="typeOptions"
      :model-value="type"
      :placeholder="t('filters.resourceType')"
      clearable
      @update:model-value="setType"
    />

    <SearchPicker
      v-if="type"
      :options="idOptions"
      :model-value="id"
      :placeholder="t('filters.resource')"
      clearable
      @update:model-value="setId"
    />

    <SearchPicker
      :options="valueOptions.map((option) => ({ value: option.value, label: humanize(option.label) }))"
      :model-value="value"
      :placeholder="valuePlaceholder || t('filters.value')"
      clearable
      @update:model-value="setValue"
    />

    <slot />

    <button
      class="ak-btn is-sm is-ghost"
      type="button"
      :disabled="!hasFilters"
      :aria-label="t('filters.reset')"
      :title="t('filters.reset')"
      @click="reset"
    >
      {{ t("filters.reset") }}
    </button>

    <span class="spacer" />

    <ListPagination
      :page="page"
      :page-size="pageSize"
      :has-next-page="hasNextPage"
      @update:page="emit('update:page', $event)"
    />
  </div>
</template>

<style scoped>
.target-filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.target-filter-bar :deep(.picker) {
  width: 190px;
}

.spacer {
  flex: 1;
}

@media (max-width: 767px) {
  .target-filter-bar :deep(.picker) {
    width: 100%;
  }
}
</style>
