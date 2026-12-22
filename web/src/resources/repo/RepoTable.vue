<template>
  <div class="repo-table">
    <DataTable
      :columns="columns"
      :rows="tableRows as unknown as Record<string, unknown>[]"
      :row-key="rowKey"
      :sort="sort"
      :manual-sorting="!!onServerSort"
      :selectable="selectable"
      :selected="selected"
      @update:sort="onSort"
      @update:selected="onSelect"
    >
      <template #cell-name="{ row }">
        <ResourceLink type="Repo" :id="rowOf(row).id" />
      </template>

      <template #cell-server="{ row }">
        <span v-if="rowOf(row).info.server_name" class="ak-small">{{ rowOf(row).info.server_name }}</span>
        <ResourceLink
          v-else-if="rowOf(row).info.server_id"
          type="Server"
          :id="rowOf(row).info.server_id ?? ''"
          :icon-size="14"
        />
        <span v-else class="ak-small">—</span>
      </template>

      <template #cell-builder="{ row }">
        <span v-if="rowOf(row).info.builder_name" class="ak-small">{{ rowOf(row).info.builder_name }}</span>
        <ResourceLink
          v-else-if="rowOf(row).info.builder_id"
          type="Builder"
          :id="rowOf(row).info.builder_id ?? ''"
          :icon-size="14"
        />
        <span v-else class="ak-small">—</span>
      </template>

      <template #cell-repo="{ row }">
        <a
          v-if="rowOf(row).info.repo_link"
          class="repo-table__link"
          :href="rowOf(row).info.repo_link"
          target="_blank"
          rel="noopener noreferrer"
        >
          {{ rowOf(row).info.repo }}
        </a>
        <span v-else class="ak-small">{{ rowOf(row).info.repo || "—" }}</span>
      </template>

      <template #cell-branch="{ row }">
        <code class="ak-small">{{ rowOf(row).info.branch || "—" }}</code>
      </template>

      <template #cell-hash="{ row }">
        <HashCompare
          :last-hash="rowOf(row).info.cloned_hash || rowOf(row).info.built_hash"
          :last-message="rowOf(row).info.cloned_message"
          :latest-hash="rowOf(row).info.latest_hash"
        />
      </template>

      <template #cell-state="{ row }">
        <RepoState :id="rowOf(row).id" />
      </template>

      <template #cell-tags="{ row }">
        <TagList :tag-ids="rowOf(row).tags ?? []" :max="3" />
      </template>

      <template #cell-actions="{ row }">
        <RepoExecutions :id="rowOf(row).id" />
      </template>
    </DataTable>
  </div>
</template>

<script setup lang="ts">
/**
 * Repo list table.
 *
 * Ported from `komodo-main/ui/src/resources/repo/table.tsx`: Name, Server /
 * Builder (the two hosts a Repo is bound to), Git Repo + Branch, latest
 * commit hash compared against what was cloned/built, state, tags and the
 * quick execution buttons. Sort keys match `SORT_KEYS.Repo`
 * (`Name`, `Repo`, `Branch`, `State`).
 *
 * `sort` is the controlled DataTable sort, and `onServerSort` is invoked when
 * the caller does the sorting on Core (`ListRepos` `sort_by` / `sort_desc`).
 * The flat rows handed to `DataTable` lift the nested `info` fields so the
 * client-side sorter can sort on `repo` / `branch` / `state`.
 */
import { computed } from "vue";
import type { Types } from "@/api/komodo-client";
import { DataTable, type DataTableColumn, type DataTableSort } from "@/ui";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import TagList from "@/components/common/TagList.vue";
import HashCompare from "@/components/common/HashCompare.vue";
import RepoState from "./RepoState.vue";
import RepoExecutions from "./RepoExecutions.vue";
import { useRepoText } from "./repo-text";
import { SORT_KEYS } from "../build/resource-kit";

const props = withDefaults(
  defineProps<{
    resources: Types.RepoListItem[];
    /** Controlled sort state. */
    sort?: DataTableSort | null;
    /** Server-side sorting: receive sort changes instead of sorting locally. */
    onServerSort?: (sort: { sort_by?: string; sort_desc?: boolean }) => void;
    selectable?: boolean;
    selected?: string[];
  }>(),
  { selectable: false, selected: () => [] },
);

const emit = defineEmits<{
  "update:sort": [DataTableSort | null];
  "update:selected": [string[]];
}>();

const t = useRepoText();

const columns = computed<DataTableColumn[]>(() => [
  { key: "name", label: t("resources.common.name"), sortable: true },
  { key: "server", label: t("resources.repo.server"), sortable: false },
  { key: "builder", label: t("resources.repo.builder"), sortable: false },
  { key: "repo", label: t("resources.repo.table.repo"), sortable: true },
  { key: "branch", label: t("resources.repo.table.branch"), sortable: true },
  { key: "hash", label: t("resources.repo.table.hash"), sortable: false },
  { key: "state", label: t("resources.common.state"), sortable: true },
  { key: "tags", label: t("resources.common.tags"), sortable: false },
  { key: "actions", label: t("resources.common.actions"), sortable: false },
]);

/** Flat rows for DataTable, carrying the original item under `raw`. */
interface TableRow {
  id: string;
  name: string;
  server: string;
  builder: string;
  repo: string;
  branch: string;
  state: Types.RepoState;
  tags: string[];
  raw: Types.RepoListItem;
}

const tableRows = computed<TableRow[]>(() =>
  props.resources.map((resource) => ({
    id: resource.id,
    name: resource.name,
    server: resource.info.server_name ?? resource.info.server_id ?? "",
    builder: resource.info.builder_name ?? resource.info.builder_id ?? "",
    repo: resource.info.repo,
    branch: resource.info.branch,
    state: resource.info.state,
    tags: resource.tags ?? [],
    raw: resource,
  })),
);

/** Recover the strongly typed Repo item from a DataTable slot row. */
function rowOf(row: unknown): Types.RepoListItem {
  return (row as TableRow).raw;
}

function rowKey(row: Record<string, unknown>): string | number {
  return (row as unknown as TableRow).id;
}

/** The DataTable `sort.key` -> Core `sort_by` field (`SORT_KEYS.Repo`). */
const SORT_BY_KEY: Record<string, string> = {
  name: SORT_KEYS.Repo[0],
  repo: SORT_KEYS.Repo[1],
  branch: SORT_KEYS.Repo[2],
  state: SORT_KEYS.Repo[3],
};

function onSort(next: DataTableSort | null) {
  emit("update:sort", next);
  if (!props.onServerSort) return;
  if (!next) {
    props.onServerSort({});
    return;
  }
  props.onServerSort({ sort_by: SORT_BY_KEY[next.key] ?? next.key, sort_desc: next.desc });
}

function onSelect(keys: Array<string | number>) {
  emit("update:selected", keys.map(String));
}
</script>

<style scoped>
.repo-table {
  min-width: 0;
}

.repo-table__link {
  color: var(--accent);
  text-decoration: none;
  overflow-wrap: anywhere;
}

.repo-table__link:hover {
  text-decoration: underline;
}
</style>
