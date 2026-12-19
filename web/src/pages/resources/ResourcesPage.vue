<script setup lang="ts">
/**
 * Generic resource list page (`/:type`, eg. `/servers`, `/stacks`).
 *
 * One page for all eleven Komodo resource types: the `:type` segment of the
 * route picks the registry bundle (`RESOURCE_COMPONENTS[type]`), then the page
 * renders that type's icon, description, `New` entry, `BatchExecutions` bar,
 * search / tag / template / update filters, TOML export and its own `Table`.
 *
 * A `:type` naming no resource (a typo) renders `ResourceNotFound`.
 */
import { computed, ref, watch } from "vue";
import { Download, Search } from "lucide-vue-next";
import { useI18n } from "@/i18n";
import type { Types } from "@/api/komodo-client";
import {
  resourceTypeOfPath,
  usableResourcePath,
  type UsableResource,
} from "@/lib/targets";
import {
  useCanCreate,
  useDebouncedTermSearch,
  useRead,
  useSetTitle,
  useTagsFilter,
} from "@/lib/hooks";
import { Button, ListPagination, PageFrame } from "@/ui";
import { RESOURCE_COMPONENTS } from "@/resources";
import ResourceNotFound from "@/resources/shared/ResourceNotFound.vue";
import ResourceIcon from "@/resources/shared/ResourceIcon.vue";
import ExportToml from "@/components/common/ExportToml.vue";
import TagsFilter from "@/components/common/TagsFilter.vue";
import TemplateQuerySelector from "@/components/common/TemplateQuerySelector.vue";
import {
  defaultTemplatesQuery,
  useFilterByUpdateAvailable,
  useTemplatesQueryBehavior,
} from "@/resources/shared/batch-state";

const props = defineProps<{
  /** The `:type` segment of the route (`servers`, `resource-syncs`, …). */
  type?: string;
}>();

const { t } = useI18n();

/** The resource type the `:type` segment names, if any. */
const resourceType = computed<UsableResource | undefined>(() =>
  resourceTypeOfPath(props.type),
);

/** The type's registered component bundle, or undefined for a bad type. */
const components = computed(() =>
  resourceType.value ? RESOURCE_COMPONENTS[resourceType.value] : undefined,
);

/** The localized human name of the type (`Server`, `Resource Sync`). */
const typeLabel = computed(() =>
  resourceType.value
    ? t(`resources.types.${resourceType.value}`)
    : t("resources.notFound"),
);

/**
 * The localized plural name of the type (`Servers`, `服务器`), for the page
 * title: proper per-locale plurals rather than a hardcoded English `s`.
 */
const pluralLabel = computed(() =>
  resourceType.value
    ? t(`nav.${resourceType.value}`)
    : t("resources.notFound"),
);

/** The list path of this type, for breadcrumbs and the empty state. */
const listPath = computed(() =>
  resourceType.value ? `/${usableResourcePath(resourceType.value)}` : "/",
);

useSetTitle(() => pluralLabel.value);

/** Whether the user may create this resource type. */
const canCreate = computed(() =>
  resourceType.value ? useCanCreate(resourceType.value).value : false,
);

/** The `New` entry / batch bar / table / description of the type. */
const newComponent = computed(() => components.value?.New);
const batchComponent = computed(() => components.value?.BatchExecutions);
const tableComponent = computed(() => components.value?.Table);
const descriptionComponent = computed(() => components.value?.Description);

/* ------------------------------------------------------------------ *
 * Filters
 * ------------------------------------------------------------------ */

const page = ref(0);
const exportOpen = ref(false);

const { search, setSearch, terms } = useDebouncedTermSearch({
  onUpdate: () => {
    page.value = 0;
  },
});

const tags = useTagsFilter();
/** Template helper: `tags` unwraps to a plain array there, so bind this. */
function setTagFilter(next: string[]) {
  tags.setTags(next);
}
const [templates, setTemplates] = useTemplatesQueryBehavior();
const [filterUpdateAvailable, toggleFilterUpdateAvailable] =
  useFilterByUpdateAvailable();

/** Whether the update filter applies to this type. */
const showUpdateFilter = computed(
  () =>
    resourceType.value === "Stack" || resourceType.value === "Deployment",
);

/**
 * The sort of the list, plus which type it was captured on: a key captured on
 * another type is ignored rather than sent to the wrong `List<Type>s`.
 */
const sort = ref<{
  type: UsableResource | undefined;
  sort_by?: string;
  sort_desc?: boolean;
}>({ type: resourceType.value });

/** The type's table reports Core sort keys (`sort_by` / `sort_desc`). */
function onSortByKeys(sortBy: string | undefined, sortDesc: boolean | undefined) {
  sort.value = {
    type: resourceType.value,
    sort_by: sortBy || undefined,
    sort_desc: sortBy ? !!sortDesc : undefined,
  };
  page.value = 0;
}

/** Swarm / Deployment tables report the DataTable key (`sortBy` / `sortDesc`). */
function onDataTableSort(next: { sortBy?: string; sortDesc?: boolean }) {
  onSortByKeys(next.sortBy, next.sortDesc);
}

/** The sort shape the rows are currently sorted by. */
const activeSort = computed(() =>
  sort.value.type === resourceType.value && sort.value.sort_by
    ? { key: sort.value.sort_by, desc: !!sort.value.sort_desc }
    : null,
);

/** The `List<Type>s` query the table reads. */
const query = computed<Record<string, unknown>>(() => {
  const result: Record<string, unknown> = { terms: terms.value };
  if (tags.value.length) result.tags = tags.value;
  result.templates = templates.value;
  if (showUpdateFilter.value && filterUpdateAvailable.value) {
    result.specific = { update_available: true };
  }
  return result;
});

const listQuery = useRead(
  (`List${resourceType.value ?? "Server"}s` as never) as never,
  () =>
    ({
      query: query.value,
      page: page.value,
      sort_by:
        sort.value.type === resourceType.value ? sort.value.sort_by : undefined,
      sort_desc:
        sort.value.type === resourceType.value
          ? sort.value.sort_desc
          : undefined,
    }) as never,
  {
    enabled: () => !!resourceType.value,
    refetchInterval: 15_000,
    placeholderData: "keepPrevious",
  },
) as unknown as {
  data?: { value?: unknown };
  isPending?: { value?: boolean };
};

/** The rows of the list. */
const resources = computed<Array<Record<string, unknown>>>(() => {
  const raw = listQuery.data?.value;
  return Array.isArray(raw) ? (raw as Array<Record<string, unknown>>) : [];
});

const loading = computed(() => listQuery.isPending?.value === true);

/** Any filter change points the list back at its first page. */
watch(
  [
    resourceType,
    () => tags.value,
    () => templates.value,
    filterUpdateAvailable,
  ],
  () => {
    page.value = 0;
  },
);

const clearFilters = computed(
  () =>
    (search.value ?? "").trim().length > 0 ||
    tags.value.length > 0 ||
    templates.value !== defaultTemplatesQuery() ||
    filterUpdateAvailable.value,
);

function resetFilters() {
  setSearch("");
  tags.clearTags();
  if (filterUpdateAvailable.value) toggleFilterUpdateAvailable();
}

const hasNextPage = computed(() => resources.value.length >= 30);

/** The payload of the TOML export dialog (this list's whole result). */
const exportQuery = computed(() => ({
  type: resourceType.value ?? "Server",
  query: query.value,
}));

/* ------------------------------------------------------------------ *
 * Per-type table wiring
 *
 * The eleven tables predate the generic page and do not share one sort
 * contract: some report Core keys (`sort_by` / `sort_desc`), some report a
 * DataTable key (`sortBy` / `sortDesc`), and a few take only the rows.
 * ------------------------------------------------------------------ */

/** Tables whose sort event carries Core `sort_by` / `sort_desc` keys. */
const CORE_SORT_TABLES: ReadonlySet<UsableResource> = new Set([
  "Server",
  "Repo",
  "ResourceSync",
]);

/** Tables whose sort event carries a DataTable `sortBy` / `sortDesc` key. */
const DATATABLE_SORT_TABLES: ReadonlySet<UsableResource> = new Set([
  "Swarm",
  "Deployment",
]);

const usesCoreSort = computed(
  () => !!resourceType.value && CORE_SORT_TABLES.has(resourceType.value),
);
const usesDataTableSort = computed(
  () => !!resourceType.value && DATATABLE_SORT_TABLES.has(resourceType.value),
);

/**
 * Table props for the current type. Only the attributes a given table
 * declares are passed, so Vue never falls through a stray `sort` / `loading`
 * onto a table that does not expect one.
 */
const tableProps = computed<Record<string, unknown>>(() => {
  const base: Record<string, unknown> = { resources: resources.value };
  if (usesCoreSort.value) {
    return {
      ...base,
      sort: activeSort.value,
      onServerSort: (next: { sort_by?: string; sort_desc?: boolean }) =>
        onSortByKeys(next.sort_by, next.sort_desc),
    };
  }
  if (usesDataTableSort.value) {
    return {
      ...base,
      loading: loading.value,
      onServerSort: onDataTableSort,
    };
  }
  return base;
});
</script>

<template>
  <ResourceNotFound v-if="!resourceType || !components" :type="undefined" />

  <PageFrame v-else>
    <template #header>
      <div class="rp-head">
        <span class="rp-head-icon">
          <ResourceIcon :type="resourceType" :size="24" />
        </span>
        <div class="rp-head-text">
          <h1 class="rp-title">{{ pluralLabel }}</h1>
          <p v-if="descriptionComponent" class="rp-desc">
            <component :is="descriptionComponent" />
          </p>
          <p v-else class="rp-desc muted small">
            {{ t("resources.title") }} · {{ typeLabel }}
          </p>
        </div>
      </div>
    </template>

    <template #actions>
      <component :is="newComponent" v-if="canCreate && newComponent" />
      <Button size="sm" variant="ghost" @click="exportOpen = true">
        <Download :size="14" />
        {{ t("exportToml.title") }}
      </Button>
    </template>

    <div class="rp-toolbar">
      <label class="rp-search">
        <Search :size="14" aria-hidden="true" />
        <input
          class="input sm"
          type="search"
          :value="search"
          :placeholder="t('resources.searchPlaceholder', { type: typeLabel })"
          :aria-label="t('resources.searchPlaceholder', { type: typeLabel })"
          @input="setSearch(($event.target as HTMLInputElement).value)"
        />
      </label>

      <TagsFilter :model-value="tags" @update:model-value="setTagFilter" />

      <TemplateQuerySelector
        :model-value="templates"
        @update:model-value="setTemplates($event as Types.TemplatesQueryBehavior)"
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

      <span class="rp-spacer" />

      <component :is="batchComponent" v-if="batchComponent" />
    </div>

    <div class="rp-body">
      <component :is="tableComponent" v-if="tableComponent" v-bind="tableProps" />

      <div v-else class="rp-empty">
        <p class="muted">{{ t("resources.empty", { type: typeLabel }) }}</p>
        <p class="muted small">{{ t("resources.emptyHint", { type: typeLabel }) }}</p>
      </div>
    </div>

    <div class="rp-foot">
      <span class="muted small">
        {{ t("resources.count", { count: resources.length, type: typeLabel }) }}
      </span>
      <span class="rp-spacer" />
      <ListPagination
        v-model:page="page"
        :page-size="30"
        :has-next-page="hasNextPage"
      />
    </div>

    <ExportToml
      v-model:open="exportOpen"
      :list-query="exportQuery"
      :tags="tags"
    />

    <span class="sr-only">{{ listPath }}</span>
  </PageFrame>
</template>

<style scoped>
.rp-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  min-width: 0;
}

.rp-head-icon {
  display: inline-grid;
  place-items: center;
  flex: none;
  width: 38px;
  height: 38px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--panel-2);
  color: var(--accent);
}

.rp-head-text {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 2px;
  min-width: 0;
}

.rp-title {
  margin: 0;
  color: var(--text);
  font-size: 20px;
  font-weight: 650;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.rp-desc {
  margin: 0;
  color: var(--text-2);
  font-size: 12.5px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.rp-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.rp-search {
  display: inline-flex;
  flex: 0 1 260px;
  align-items: center;
  gap: 6px;
  min-width: 180px;
  padding: 0 8px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--panel);
  color: var(--muted);
}

.rp-search input {
  flex: 1 1 auto;
  min-width: 0;
  padding-left: 0;
  padding-right: 0;
  border: 0;
  background: transparent;
  outline: none;
}

.rp-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  min-width: 0;
}

.rp-empty {
  display: grid;
  gap: 4px;
  padding: 28px 0;
  text-align: center;
}

.rp-foot {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.rp-spacer {
  flex: 1 1 auto;
}
</style>
