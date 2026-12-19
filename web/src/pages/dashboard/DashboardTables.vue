<script setup lang="ts">
/**
 * Dashboard Tables mode: one grouped table per resource type, all filtered by
 * the shared toolbar search box and the global tag filter.
 *
 * Each section owns its own `List<type>s` query so a slow type never blocks
 * the others; a section collapses to keep a long dashboard navigable.
 */
import { computed, ref } from "vue";
import { ChevronDown, ChevronRight } from "lucide-vue-next";
import { useDebouncedTermSearch, useRead, useTagsFilter } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import {
  SIDEBAR_RESOURCES,
  usableResourcePath,
  type UsableResource,
} from "@/lib/targets";
import TagsFilter from "@/components/common/TagsFilter.vue";
import { ResourceIcon } from "@/resources/shared/ResourceIcon.vue";
import { ResourceLink } from "@/resources/shared/ResourceLink.vue";
import {
  DataTable,
  SearchInput,
  StatusBadge,
  type DataTableColumn,
} from "@/ui";
import NoResources from "./NoResources.vue";

const { t } = useI18n();

const { search, setSearch, terms } = useDebouncedTermSearch({});
const tagsFilter = useTagsFilter();
/** The selected tag ids, for query params. */
const tags = tagsFilter;
/** Bind the picked ids back into the filter store. */
const setTags = (next: string[]) => tagsFilter.setTags(next);

/** Which sections are collapsed, keyed by type. */
const collapsed = ref<Record<string, boolean>>({});

function toggle(type: UsableResource) {
  collapsed.value = { ...collapsed.value, [type]: !collapsed.value[type] };
}

const columns = computed<DataTableColumn[]>(() => [
  { key: "name", label: t("common.name"), sortable: true },
  { key: "state", label: t("common.status"), width: "160px" },
  { key: "tags", label: t("resources.sectionTags"), hideOnSmall: true },
]);

/** Shared list query params: the same terms and tags for every type. */
const listParams = computed(() => ({
  query: {
    terms: terms.value,
    tags: tags.value,
  },
  limit: 0,
}));

/* One read per type so each response keeps its precise list-item type. */
const servers = useRead("ListServers", listParams, { refetchInterval: 15_000 }).data;
const swarms = useRead("ListSwarms", listParams, { refetchInterval: 15_000 }).data;
const stacks = useRead("ListStacks", listParams, { refetchInterval: 15_000 }).data;
const deployments = useRead("ListDeployments", listParams, { refetchInterval: 15_000 }).data;
const builds = useRead("ListBuilds", listParams, { refetchInterval: 15_000 }).data;
const repos = useRead("ListRepos", listParams, { refetchInterval: 15_000 }).data;
const procedures = useRead("ListProcedures", listParams, { refetchInterval: 15_000 }).data;
const actions = useRead("ListActions", listParams, { refetchInterval: 15_000 }).data;
const syncs = useRead("ListResourceSyncs", listParams, { refetchInterval: 15_000 }).data;
const builders = useRead("ListBuilders", listParams, { refetchInterval: 15_000 }).data;
const alerters = useRead("ListAlerters", listParams, { refetchInterval: 15_000 }).data;

interface Row {
  [key: string]: unknown;
  id: string;
  name: string;
  state?: string;
  tags: string[];
}

/** Shape a list item for `DataTable`: keep the fields the columns need. */
function toRows(list: unknown): Row[] {
  if (!Array.isArray(list)) return [];
  return list.map((entry) => {
    const item = entry as {
      id?: unknown;
      name?: unknown;
      tags?: unknown;
      info?: { state?: unknown } | null;
    };
    return {
      id: String(item.id ?? ""),
      name: String(item.name ?? ""),
      state: typeof item.info?.state === "string" ? item.info.state : undefined,
      tags: Array.isArray(item.tags) ? item.tags.map(String) : [],
    };
  });
}

interface TableSection {
  type: UsableResource;
  name: string;
  to: string;
  rows: Row[];
}

const sections = computed<TableSection[]>(() => {
  const rowsByType: Record<UsableResource, Row[]> = {
    Server: toRows(servers.value),
    Swarm: toRows(swarms.value),
    Stack: toRows(stacks.value),
    Deployment: toRows(deployments.value),
    Build: toRows(builds.value),
    Repo: toRows(repos.value),
    Procedure: toRows(procedures.value),
    Action: toRows(actions.value),
    ResourceSync: toRows(syncs.value),
    Builder: toRows(builders.value),
    Alerter: toRows(alerters.value),
  };

  return SIDEBAR_RESOURCES.map((type) => ({
    type,
    name: t(`resources.types.${type}`),
    to: `/${usableResourcePath(type)}`,
    rows: rowsByType[type],
  }));
});
</script>

<template>
  <div class="dashboard-tables">
    <div class="dashboard-tables__toolbar">
      <SearchInput
        :model-value="search"
        :placeholder="t('common.searchPlaceholder')"
        @update:model-value="setSearch"
      />
      <TagsFilter :model-value="tags" @update:model-value="setTags" />
    </div>

    <NoResources />

    <section
      v-for="section in sections"
      :key="section.type"
      class="dashboard-tables__section"
    >
      <header class="dashboard-tables__head">
        <button
          type="button"
          class="dashboard-tables__toggle"
          :aria-expanded="!collapsed[section.type]"
          @click="toggle(section.type)"
        >
          <ChevronDown v-if="!collapsed[section.type]" :size="15" aria-hidden="true" />
          <ChevronRight v-else :size="15" aria-hidden="true" />
          <ResourceIcon :type="section.type" :size="15" aria-hidden="true" />
          <span>{{ section.name }}</span>
          <span class="dashboard-tables__count">{{ section.rows.length }}</span>
        </button>

        <RouterLink :to="section.to" class="dashboard-tables__all">
          {{ t("common.viewAll") }}
        </RouterLink>
      </header>

      <DataTable
        v-if="!collapsed[section.type]"
        :columns="columns"
        :rows="section.rows"
        :label="section.name"
        :empty-title="t('common.empty')"
        row-key="id"
      >
        <template #cell-name="{ row }">
          <ResourceLink
            :type="section.type"
            :id="(row as Row).id"
            class="dashboard-tables__link"
          />
        </template>

        <template #cell-state="{ row }">
          <StatusBadge
            v-if="(row as Row).state"
            :label="String((row as Row).state)"
          />
          <span v-else class="muted">—</span>
        </template>

        <template #cell-tags="{ row }">
          <span class="dashboard-tables__tags">
            <span
              v-for="tag in (row as Row).tags"
              :key="tag"
              class="dashboard-tables__tag"
            >
              {{ tag }}
            </span>
          </span>
        </template>
      </DataTable>
    </section>
  </div>
</template>

<style scoped>
.dashboard-tables {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
  min-width: 0;
  max-width: 100%;
}

.dashboard-tables__toolbar {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.dashboard-tables__section {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  min-width: 0;
  max-width: 100%;
  padding: 12px 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--panel);
}

.dashboard-tables__head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.dashboard-tables__toggle {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  padding: 4px 6px;
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text);
  font-size: 13px;
  font-weight: 650;
  cursor: pointer;
}

.dashboard-tables__toggle:hover {
  background: var(--hover);
}

.dashboard-tables__count {
  padding: 0 6px;
  border-radius: var(--radius-xs);
  background: var(--panel-3);
  color: var(--muted);
  font-family: var(--mono);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.dashboard-tables__all {
  margin-left: auto;
  color: var(--accent-text);
  font-size: 12px;
  text-decoration: none;
}

.dashboard-tables__all:hover {
  text-decoration: underline;
}

.dashboard-tables__tags {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
}

.dashboard-tables__tag {
  padding: 0 7px;
  border-radius: var(--radius-xs);
  background: var(--panel-3);
  color: var(--muted);
  font-size: 11px;
}

@media (prefers-reduced-motion: reduce) {
  .dashboard-tables__toggle {
    transition: none;
  }
}
</style>
