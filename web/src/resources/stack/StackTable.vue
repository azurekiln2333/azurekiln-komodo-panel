<script setup lang="ts">
/**
 * The Stacks resource table (`ListStacks`): name (+ update badge), source
 * (host / repo / UI), host (Swarm or Server), state, tags, and the batch
 * execution menu for the ticked rows.
 *
 * Mirrors `komodo-main/ui/src/resources/stack/table.tsx`. The columns follow
 * the reference order and each cell links to the resource it names.
 */
import { computed, ref } from "vue";
import { RouterLink } from "vue-router";
import type { StackListItem } from "@/api/komodo-client/types";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import FileSource from "@/components/common/FileSource.vue";
import TagList from "@/components/common/TagList.vue";
import {
  DataTable,
  type DataTableColumn,
  type DataTableSort,
} from "@/ui";
import StackState from "./StackState.vue";
import StackUpdateBadge from "./StackUpdateBadge.vue";
import StackBatchExecutions from "./StackBatchExecutions.vue";

/** One row of the Stacks table: the list item plus its sortable columns. */
interface StackRow {
  id: string;
  name: string;
  tags: string[];
  /** `Swarm` or `Server`, by the Stack's deploy target. */
  hostType: "Swarm" | "Server";
  hostId: string;
  hostName?: string;
  /** Host / linked repo / repo:branch / UI. */
  source: string;
  state: string;
  info: StackListItem["info"];
}

const props = withDefaults(
  defineProps<{
    resources: StackListItem[];
    loading?: boolean;
    /** Show the batch execution menu for the ticked rows. */
    selectable?: boolean;
  }>(),
  { loading: false, selectable: true },
);

const emit = defineEmits<{
  "server-sort": [sort: { sortBy?: string; sortDesc?: boolean }];
}>();

const { t } = useI18n();

const sort = ref<DataTableSort | null>({ key: "Name", desc: false });
const selection = ref<Array<string | number>>([]);

const selectedNames = computed(() =>
  props.resources
    .filter((stack) => selection.value.includes(stack.name))
    .map((stack) => stack.name),
);

const columns = computed<DataTableColumn[]>(() => [
  { key: "name", label: t("common.name"), sortable: true },
  { key: "source", label: t("stacks.table.source"), sortable: true },
  { key: "hostId", label: t("stacks.table.host"), sortable: true },
  { key: "state", label: t("resources.stack.state"), sortable: true },
  { key: "tags", label: t("resources.sectionTags"), sortable: true },
]);

/** `linked_repo` holds an id; sorting follows the Repo name on screen. */
const repos = useRead("ListRepos", {}).data;
const repoNames = computed(
  () => new Map((repos.value ?? []).map((repo) => [repo.id, repo.name])),
);

function sourceLabel(stack: StackListItem): string {
  if (stack.info.files_on_host) return t("stacks.table.sourceHost");
  if (stack.info.linked_repo) {
    return repoNames.value.get(stack.info.linked_repo) ?? stack.info.linked_repo;
  }
  if (stack.info.repo) {
    return stack.info.branch
      ? `${stack.info.repo}:${stack.info.branch}`
      : stack.info.repo;
  }
  return t("stacks.table.sourceUi");
}

const rows = computed<StackRow[]>(() =>
  props.resources.map((stack) => ({
    id: stack.id,
    name: stack.name,
    tags: stack.tags ?? [],
    hostType: stack.info.swarm_id ? "Swarm" : "Server",
    hostId: stack.info.swarm_id || stack.info.server_id,
    hostName: stack.info.swarm_id ? stack.info.swarm_name : stack.info.server_name,
    source: sourceLabel(stack),
    state: stack.info.state,
    info: stack.info,
  })),
);

function rowKey(row: Record<string, unknown>): string {
  return String((row as unknown as StackRow).id);
}

function onSort(next: DataTableSort | null) {
  sort.value = next;
  emit("server-sort", { sortBy: next?.key, sortDesc: next?.desc });
}

/** Row accessor for the `cell-*` slots, typed for the template. */
function asRow(row: Record<string, unknown>): StackRow {
  return row as unknown as StackRow;
}
</script>

<template>
  <section class="stack-table">
    <header class="stack-table__head">
      <h2 class="stack-table__title">{{ t("resources.stack.title") }}</h2>
      <span class="stack-table__count">{{ resources.length }}</span>
      <div class="stack-table__actions">
        <StackBatchExecutions v-if="selectable" :selected="selectedNames" />
      </div>
    </header>

    <DataTable
      :columns="columns"
      :rows="rows as unknown as Record<string, unknown>[]"
      :row-key="rowKey"
      :sort="sort"
      :loading="loading"
      :selectable="selectable"
      :selected="selection"
      :label="t('resources.stack.title')"
      :empty-title="t('stacks.table.empty')"
      :empty-message="t('stacks.table.emptyHint')"
      @update:sort="onSort"
      @update:selected="selection = $event"
    >
      <template #cell-name="{ row }">
        <span class="stack-table__name">
          <RouterLink
            class="stack-table__link"
            :to="`/stacks/${encodeURIComponent(asRow(row).id)}`"
          >
            {{ asRow(row).name }}
          </RouterLink>
          <StackUpdateBadge :id="asRow(row).id" />
        </span>
      </template>

      <template #cell-source="{ row }">
        <span class="stack-table__source">
          <FileSource :info="asRow(row).info" />
          <span v-if="asRow(row).info.branch" class="ak-small ak-muted">
            {{ asRow(row).info.branch }}
          </span>
        </span>
      </template>

      <template #cell-hostId="{ row }">
        <RouterLink
          v-if="asRow(row).hostId"
          class="stack-table__host"
          :to="`/${asRow(row).hostType === 'Swarm' ? 'swarms' : 'servers'}/${encodeURIComponent(asRow(row).hostId)}`"
        >
          {{ asRow(row).hostName || asRow(row).hostId }}
        </RouterLink>
        <span v-else class="ak-muted">{{ t("stacks.state.unknown") }}</span>
      </template>

      <template #cell-state="{ row }">
        <StackState :id="asRow(row).id" />
      </template>

      <template #cell-tags="{ row }">
        <TagList :tag-ids="asRow(row).tags" :max="3" />
      </template>
    </DataTable>
  </section>
</template>

<style scoped>
.stack-table {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.stack-table__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.stack-table__title {
  margin: 0;
  font-size: 15px;
  font-weight: 650;
  color: var(--text);
}

.stack-table__count {
  min-width: 22px;
  padding: 0 7px;
  font-size: 11.5px;
  font-weight: 600;
  line-height: 18px;
  text-align: center;
  color: var(--accent-text);
  background: var(--accent-weak);
  border-radius: 999px;
}

.stack-table__actions {
  margin-left: auto;
}

.stack-table__name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.stack-table__link {
  color: inherit;
  font-weight: 550;
  text-decoration: none;
}

.stack-table__link:hover {
  color: var(--accent);
  text-decoration: underline;
}

.stack-table__host {
  color: var(--accent);
  text-decoration: none;
}

.stack-table__host:hover {
  text-decoration: underline;
}

.stack-table__source {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  white-space: nowrap;
}
</style>
