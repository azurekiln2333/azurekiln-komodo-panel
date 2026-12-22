<script setup lang="ts">
/**
 * Global terminals list (`/terminals`).
 *
 * Ported from `komodo-main/ui/src/pages/terminals/index.tsx`:
 *  - server-side search (`useDebouncedTermSearch`), sort (`TerminalSortBy`)
 *    and pagination;
 *  - `NewTerminalModal` (Server / Container / Stack / Deployment);
 *  - per-row delete and `BatchDeleteAllTerminals`.
 */
import { computed, ref, watch } from "vue";
import { RouterLink } from "vue-router";
import { Terminal as TerminalIcon, X, Zap } from "@/ui/ak-icons";
import { Types } from "@/api/komodo-client";
import {
  useRead,
  useSetTitle,
  useDebouncedTermSearch,
} from "@/lib/hooks";
import { terminalLink } from "@/lib/links";
import { fmtDateWithMinutes } from "@/lib/formatting";
import { useI18n } from "@/i18n";
import DataTable from "@/ui/DataTable.vue";
import type { DataTableColumn, DataTableSort } from "@/ui/DataTable.vue";
import { readData } from "@/resources/shared/query";
import ListPagination from "@/ui/ListPagination.vue";
import PageFrame from "@/ui/PageFrame.vue";
import Button from "@/ui/Button.vue";
import EmptyState from "@/ui/EmptyState.vue";
import TerminalTargetLink from "@/components/terminal/TerminalTargetLink.vue";
import QuickExecModal from "@/components/terminal/QuickExecModal.vue";
import { tf } from "@/lib/i18n-fallback";
import NewTerminalModal from "./NewTerminalModal.vue";
import DeleteTerminal from "./DeleteTerminal.vue";
import BatchDeleteAllTerminals from "./BatchDeleteAllTerminals.vue";

const { t } = useI18n();
useSetTitle(t("terminals.title"));

const TERMINAL_SORT_KEYS = Object.values(Types.TerminalSortBy) as string[];

const page = ref(0);
const sort = ref<{ sort_by?: Types.TerminalSortBy; sort_desc?: boolean }>({});

const { search, setSearch, terms } = useDebouncedTermSearch({
  onUpdate: () => {
    page.value = 0;
  },
});

const { data, isPending, refetch } = useRead(
  "ListTerminals",
  () => ({
    terms: terms.value,
    page: page.value,
    sort_by: sort.value.sort_by,
    sort_desc: sort.value.sort_desc,
  }),
  { refetchInterval: 15_000, placeholderData: "keepPrevious" },
);

const terminals = computed<Types.Terminal[]>(() => readData<Types.Terminal[]>({ data: data as never }).value ?? []);
// Reset to the first page whenever the query changes so a sort / search
// never points past the last page.
watch(
  [() => terms.value, () => sort.value.sort_by, () => sort.value.sort_desc],
  () => {
    page.value = 0;
  },
);

const tableSort = computed<DataTableSort | null>(() => {
  if (!sort.value.sort_by) return null;
  return { key: sort.value.sort_by, desc: !!sort.value.sort_desc };
});

const columns = computed<DataTableColumn[]>(() => [
  { key: "name", label: t("common.name"), sortable: true },
  { key: "target", label: t("terminals.target") },
  { key: "command", label: t("terminals.command") },
  { key: "stored_size_kb", label: t("docker.size"), sortable: true, numeric: true },
  { key: "created_at", label: t("common.created"), sortable: true },
  { key: "actions", label: t("common.actions") },
]);

function onSort(next: DataTableSort | null) {
  if (!next || !TERMINAL_SORT_KEYS.includes(next.key)) {
    sort.value = {};
    return;
  }
  sort.value = {
    sort_by: next.key as Types.TerminalSortBy,
    sort_desc: next.desc,
  };
}

const searching = computed(() => (search.value ?? "").trim() !== "" || (terms.value?.length ?? 0) > 0);

const newOpen = ref(false);
const quickExecOpen = ref(false);

function refreshList() {
  void refetch();
}
</script>

<template>
  <PageFrame
    :title="t('terminals.title')"
    :subtitle="t('terminals.description')"
  >
    <template #actions>
      <Button variant="primary" @click="quickExecOpen = true">
        <Zap :size="15" />
        {{ tf("quickExec.open", "Quick exec") }}
      </Button>
      <Button variant="default" @click="newOpen = true">
        <TerminalIcon :size="15" />
        {{ t("terminals.new") }}
      </Button>
    </template>

    <div class="terminals-toolbar">
      <div class="ak-input-wrap has-leading">
        <svg
          class="ak-input-leading ak-icon"
          viewBox="0 0 24 24"
          width="16"
          height="16"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.2-3.2" />
        </svg>
        <input
          :value="search"
          class="ak-input"
          type="search"
          :placeholder="t('common.searchPlaceholder')"
          @input="setSearch(($event.target as HTMLInputElement).value)"
        />
        <button
          v-if="search"
          type="button"
          class="ak-icon-btn is-sm"
          :aria-label="t('common.clear')"
          @click="setSearch('')"
        >
          <X :size="14" />
        </button>
      </div>

      <BatchDeleteAllTerminals
        :no-terminals="terminals.length === 0"
        :searching="searching"
        @deleted="refreshList"
      />

      <ListPagination
        v-model:page="page"
        :page-size="terminals.length || 30"
        :has-next-page="terminals.length >= 30"
      />
    </div>

    <DataTable
      :columns="columns"
      :rows="terminals as unknown as Record<string, unknown>[]"
      :row-key="(row) => (row as unknown as Types.Terminal).name"
      manual-sort
      :sort="tableSort"
      :loading="isPending"
      :empty-title="t('terminals.noTerminals')"
      :empty-message="t('terminals.noTerminalsHint')"
      @update:sort="onSort"
    >
      <template #cell-name="{ row }">
        <RouterLink
          :to="terminalLink(row as unknown as Types.Terminal)"
          class="terminal-name-link"
        >
          <TerminalIcon :size="14" />
          {{ (row as unknown as Types.Terminal).name }}
        </RouterLink>
      </template>

      <template #cell-target="{ row }">
        <TerminalTargetLink :target="(row as unknown as Types.Terminal).target" />
      </template>

      <template #cell-command="{ row }">
        <span class="ak-mono ak-small">
          {{ (row as unknown as Types.Terminal).command }}
        </span>
      </template>

      <template #cell-stored_size_kb="{ row }">
        <span class="ak-mono ak-small">
          {{ Math.round((row as unknown as Types.Terminal).stored_size_kb) }} KiB
        </span>
      </template>

      <template #cell-created_at="{ row }">
        <span class="ak-small">
          {{
            fmtDateWithMinutes(
              Number((row as unknown as Types.Terminal).created_at),
            )
          }}
        </span>
      </template>

      <template #cell-actions="{ row }">
        <DeleteTerminal
          :target="(row as unknown as Types.Terminal).target"
          :terminal="(row as unknown as Types.Terminal).name"
          @deleted="refreshList"
        />
      </template>
    </DataTable>

    <EmptyState
      v-if="!isPending && !terminals.length"
      :title="t('terminals.noTerminals')"
      :message="t('terminals.noTerminalsHint')"
    >
      <template #actions>
        <Button variant="primary" @click="newOpen = true">
          <TerminalIcon :size="15" />
          {{ t("terminals.new") }}
        </Button>
      </template>
    </EmptyState>

    <NewTerminalModal v-model:open="newOpen" @created="refreshList" />
    <QuickExecModal v-model:open="quickExecOpen" />
  </PageFrame>
</template>

<style scoped>
.terminals-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.terminals-toolbar .ak-input-wrap {
  min-width: min(220px, 100%);
  flex: 0 1 320px;
}

.terminal-name-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: inherit;
  text-decoration: none;
  font-weight: 500;
}

.terminal-name-link:hover {
  color: var(--accent);
  text-decoration: underline;
}
</style>
