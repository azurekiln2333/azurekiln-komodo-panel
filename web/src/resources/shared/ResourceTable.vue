<script lang="ts">
/**
 * The default component, also exported under its own name: the pages use
 * both `import X from` and `import { X } from`.
 */
export { default as ResourceTable } from "./ResourceTable.vue";
</script>

<script setup lang="ts">
/**
 * The list body of a resource type: toolbar (new, batch executions, search,
 * tag / template / update filters, TOML export) above the type's own table,
 * or the built-in `ResourceDataTable` when the folder ships none.
 *
 * Ported from `komodo-main/ui/src/resources/table.tsx`. Every filter and the
 * sort point back at page 0, otherwise the query can point past the last
 * page and come back empty.
 */
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { Download } from "@/ui/ak-icons";
import { Types } from "@/api/komodo-client";
import {
  useCanCreate,
  useDebouncedTermSearch,
  useRead,
  useTagsFilter,
} from "@/lib/hooks";
import type { UsableResource } from "@/lib/targets";
import { Button, ListPagination, SearchInput } from "@/ui";
import type { DataTableSort } from "@/ui";
import TagsFilter from "@/components/common/TagsFilter.vue";
import TemplateQuerySelector from "@/components/common/TemplateQuerySelector.vue";
import ExportToml from "@/components/common/ExportToml.vue";
import ResourceNotFound from "./ResourceNotFound.vue";
import ResourceDataTable from "./ResourceDataTable.vue";
import ResourceLink from "./ResourceLink.vue";
import {
  useFilterByUpdateAvailable,
  useSelectedResources,
  useTemplatesQueryBehavior,
} from "./batch-state";
import { useResourceComponents } from "./registry";
import { readData, readPending } from "./query";
import { useI18n } from "@/i18n";

const props = defineProps<{
  type: UsableResource;
  showTagsQuery?: boolean;
  showTemplateQuery?: boolean;
  showAvailableUpdatesQuery?: boolean;
  /** Extra `specific` filters for the list query. */
  specific?: Record<string, unknown>;
}>();

const { t } = useI18n();

const components = useResourceComponents(() => props.type);
const canCreate = useCanCreate(props.type);

/**
 * The rows picked for the batch executions belong to this table: the
 * selection is per resource type, so it is cleared when the table goes.
 */
const [, setSelected] = useSelectedResources(props.type);
onBeforeUnmount(() => setSelected([]));

const page = ref(0);
const exportOpen = ref(false);

const { search, setSearch, terms } = useDebouncedTermSearch({
  onUpdate: () => {
    page.value = 0;
  },
});

const [filterUpdateAvailable, toggleFilterUpdateAvailable] =
  useFilterByUpdateAvailable();

const tags = useTagsFilter();
/**
 * `useTagsFilter()` returns the computed ref itself with the helper methods
 * attached (`Object.assign(tags, { setTags, addTag, removeTag, clearTags })`).
 * Destructuring it as `{ tags }` yielded the helpers object, which carries no
 * `.tags` / `.setTags` / `.clearTags` at all. Alias the methods explicitly so
 * the template reads both the ref (`tagsModel`) and the helpers.
 */
const tagsModel = tags;
const setTags = tags.setTags;
const clearTags = tags.clearTags;
const [templates, setTemplates] = useTemplatesQueryBehavior();

/** The sort is per type: a key captured on another type is ignored. */
const sort = ref<{
  type: UsableResource;
  sort_by?: string;
  sort_desc?: boolean;
}>({ type: props.type });

const activeSort = computed<DataTableSort | null>(() => {
  const value = sort.value;
  if (value.type !== props.type || !value.sort_by) return null;
  return { key: value.sort_by, desc: !!value.sort_desc };
});

function onServerSort(next: { sort_by?: string; sort_desc?: boolean }) {
  sort.value = { type: props.type, ...next };
  page.value = 0;
}

/** The `List<Type>s` query of the table. */
const query = computed<Record<string, unknown>>(() => {
  const result: Record<string, unknown> = { terms: terms.value };
  if (props.showTagsQuery && tagsModel.value.length) {
    result.tags = tagsModel.value;
  }
  if (props.showTemplateQuery) {
    result.templates = templates.value;
  }
  const updateFilter =
    props.showAvailableUpdatesQuery &&
    (props.type === "Stack" || props.type === "Deployment");
  if (updateFilter || props.specific) {
    result.specific = {
      ...(updateFilter ? { update_available: filterUpdateAvailable.value } : {}),
      ...props.specific,
    };
  }
  return result;
});

const listQuery = useRead(
  `List${props.type}s` as never,
  () =>
    ({
      query: query.value,
      page: page.value,
      sort_by: sort.value.type === props.type ? sort.value.sort_by : undefined,
      sort_desc:
        sort.value.type === props.type ? sort.value.sort_desc : undefined,
    }) as never,
  { refetchInterval: 15_000, placeholderData: "keepPrevious" },
);

const resources = readData<Types.ResourceListItem<unknown>[]>(
  listQuery as never,
);
const loading = readPending(listQuery as never);

/** The template selector of the toolbar. */
function onTemplateChange(next: string) {
  setTemplates(next as Types.TemplatesQueryBehavior);
  page.value = 0;
}

/** Any filter change points back at the first page. */
watch(
  [
    () => props.type,
    () => tagsModel.value,
    () => templates.value,
    () => filterUpdateAvailable.value,
  ],
  () => {
    page.value = 0;
  },
);

const clearFilters = computed(
  () =>
    (search.value ?? "").trim().length > 0 ||
    tagsModel.value.length > 0 ||
    templates.value !== Types.TemplatesQueryBehavior.Exclude ||
    filterUpdateAvailable.value,
);

function resetFilters() {
  setSearch("");
  clearTags();
  if (filterUpdateAvailable.value) toggleFilterUpdateAvailable();
}

const hasNextPage = computed(() => (resources.value?.length ?? 0) >= 30);

const tableComponent = computed(() => components.value?.Table);
const batchComponent = computed(() => components.value?.BatchExecutions);
const newComponent = computed(() => components.value?.New);

/** The `list` of the TOML export dialog. */
const exportListQuery = computed(() => ({ type: props.type, query: query.value }));

/** Whether the update filter applies to this type. */
const showUpdateFilter = computed(
  () =>
    !!props.showAvailableUpdatesQuery &&
    (props.type === "Stack" || props.type === "Deployment"),
);
</script>

<template>
  <div v-if="!components" class="resource-table-missing">
    <ResourceNotFound :type="type" />
  </div>

  <div v-else class="resource-table">
    <div class="resource-table-toolbar">
      <component :is="newComponent" v-if="canCreate && newComponent" />
      <component :is="batchComponent" v-if="batchComponent" />

      <SearchInput
        :model-value="search"
        :placeholder="t('resources.searchPlaceholder', { type })"
        @update:model-value="setSearch"
      />

      <TagsFilter
        v-if="showTagsQuery"
        :model-value="tagsModel"
        @update:model-value="setTags"
      />

      <TemplateQuerySelector
        v-if="showTemplateQuery"
        :model-value="templates"
        @update:model-value="onTemplateChange"
      />

      <Button
        v-if="showUpdateFilter"
        size="sm"
        :variant="filterUpdateAvailable ? 'primary' : 'default'"
        :aria-pressed="filterUpdateAvailable"
        @click="toggleFilterUpdateAvailable"
      >
        {{ t("resources.availableUpdates") }}
      </Button>

      <Button
        v-if="clearFilters"
        size="sm"
        variant="ghost"
        @click="resetFilters"
      >
        {{ t("common.clearFilters") }}
      </Button>

      <span class="toolbar-spacer" />

      <Button size="sm" variant="ghost" @click="exportOpen = true">
        <Download :size="14" />
        {{ t("dashboard.exportToml") }}
      </Button>
    </div>

    <component
      :is="tableComponent"
      v-if="tableComponent"
      :resources="resources ?? []"
      :on-server-sort="onServerSort"
      :sort="activeSort"
      :loading="loading"
    />

    <ResourceDataTable
      v-else
      :type="type"
      :resources="resources ?? []"
      :columns="[
        { key: 'name', label: t('common.name'), sortable: true },
        { key: 'tags', label: t('resources.sectionTags') },
      ]"
      :sort-keys="['name']"
      :on-server-sort="onServerSort"
      :sort="activeSort"
      :loading="loading"
    >
      <template #cell-name="{ row }">
        <ResourceLink
          :type="type"
          :id="(row as unknown as Types.ResourceListItem<unknown>).id"
        />
      </template>
    </ResourceDataTable>

    <div class="resource-table-foot">
      <ListPagination
        v-model:page="page"
        :page-size="30"
        :has-next-page="hasNextPage"
      />
    </div>

    <ExportToml
      v-model:open="exportOpen"
      :list-query="exportListQuery"
      :tags="tagsModel"
    />
  </div>
</template>

<style scoped>
.resource-table {
  display: grid;
  gap: 12px;
  min-width: 0;
}

.resource-table-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.resource-table-toolbar :deep(.ak-input-wrap) {
  min-width: 180px;
  flex: 0 1 280px;
}

.toolbar-spacer {
  flex: 1 1 auto;
}

.resource-table-foot {
  display: flex;
  justify-content: flex-end;
}

.resource-table-missing {
  padding: 24px 0;
}
</style>
