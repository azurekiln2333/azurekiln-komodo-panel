<script setup lang="ts">
/**
 * A containers table for one Server (or any pre-filtered container list),
 * with inline search, pruning and batch executions.
 *
 * Used by the Server's Docker tab, the Image page and the Volume page —
 * the three places Komodo shows "the containers belonging to X". The
 * caller owns the query (they already have the list for other purposes),
 * so this renders and acts, but never fetches.
 */
import { computed, ref } from "vue";
import type { Types } from "@/api/komodo-client";
import { DataTable, type DataTableColumn, type DataTableSort } from "@/ui";
import StatusBadge from "@/ui/StatusBadge.vue";
import SearchInput from "@/ui/SearchInput.vue";
import { fmtContainerState } from "@/lib/formatting";
import { containerStateIntention } from "@/lib/color";
import { useI18n } from "@/i18n";
import DockerLink from "./DockerLink.vue";
import ContainerPorts from "./ContainerPorts.vue";
import DockerBatchExecutions from "./DockerBatchExecutions.vue";
import PruneButton from "./PruneButton.vue";
import {
  useDockerSelection,
  useDockerVisibleRows,
  dockerSelectKey,
} from "./selection";

const props = withDefaults(
  defineProps<{
    serverId: string;
    containers: Types.ListContainersResponse;
    /** Offer the Prune button when a container isn't running. */
    prune?: boolean;
    /** Offer multi-select and the batch execution menu. */
    selectable?: boolean;
    /** Section title; omit when the parent already renders one. */
    title?: string;
    /** Start collapsed (the section keeps its header). */
    collapsible?: boolean;
  }>(),
  { prune: false, selectable: false, collapsible: false },
);

const { t } = useI18n();

const search = ref("");
const shown = ref(!props.collapsible);

const filtered = computed(() => {
  const term = search.value.trim().toLowerCase();
  const list = props.containers ?? [];
  if (!term) return list;
  return list.filter((container) => container.name.toLowerCase().includes(term));
});

const rows = computed(() => filtered.value as unknown as Record<string, unknown>[]);

const rowKeys = computed(() =>
  filtered.value.map((container) => dockerSelectKey(props.serverId, container.name)),
);

/** The Server's rows only: a selection made elsewhere never leaks in. */
useDockerVisibleRows("Container", () => rowKeys.value);

const { selected, setSelected } = useDockerSelection("Container", () => rowKeys.value);

const allRunning = computed(
  () =>
    (props.containers ?? []).length > 0 &&
    props.containers.every(
      (container) => container.state === "running",
    ),
);

const sort = ref<DataTableSort | null>(null);

const columns = computed<DataTableColumn[]>(() => [
  { key: "name", label: t("common.name"), sortable: true },
  { key: "state", label: t("docker.state"), sortable: true, width: "200px" },
  { key: "image", label: t("docker.image"), sortable: true },
  { key: "ports", label: t("docker.ports"), width: "220px" },
]);

function containerAt(row: Record<string, unknown>) {
  return row as unknown as Types.ContainerListItem;
}
</script>

<template>
  <section class="containers-section">
    <header class="cs-head">
      <button
        v-if="collapsible"
        class="cs-title cs-title-btn"
        type="button"
        :aria-expanded="shown"
        @click="shown = !shown"
      >
        <svg
          class="ak-icon"
          :style="{ transform: shown ? 'rotate(90deg)' : 'none' }"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="m9 6 6 6-6 6" />
        </svg>
        {{ title ?? t("docker.containers") }}
        <span class="cs-count">{{ containers.length }}</span>
      </button>
      <h3 v-else-if="title" class="cs-title">{{ title }}</h3>
      <span v-else class="cs-title">{{ t("docker.containers") }}</span>

      <div class="cs-actions">
        <SearchInput
          v-model="search"
          :placeholder="t('docker.searchContainers')"
          :disabled="!shown"
        />
        <PruneButton
          v-if="prune && shown && !allRunning"
          kind="Containers"
          :server-id="serverId"
        />
        <DockerBatchExecutions
          v-if="selectable && shown"
          type="Container"
          :count="selected.length"
        />
      </div>
    </header>

    <DataTable
      v-if="shown"
      class="containers-table"
      v-model:sort="sort"
      :columns="columns"
      :rows="rows"
      :row-key="(row) => String((row as any).name)"
      :selectable="selectable"
      :selected="selected"
      :empty-title="t('docker.noContainers')"
      @update:selected="(keys) => setSelected(keys.map(String))"
    >
      <template #cell-name="{ row }">
        <DockerLink
          type="Container"
          :server-id="serverId"
          :name="containerAt(row).name"
        />
      </template>

      <template #cell-state="{ row }">
        <StatusBadge
          :label="fmtContainerState(containerAt(row).state, containerAt(row).health) ?? ''"
          :tone="
            containerStateIntention(
              containerAt(row).state,
              containerAt(row).health,
            ) === 'Good'
              ? 'running'
              : containerStateIntention(
                    containerAt(row).state,
                    containerAt(row).health,
                  ) === 'Warning'
                ? 'warning'
                : containerStateIntention(
                      containerAt(row).state,
                      containerAt(row).health,
                    ) === 'Critical'
                  ? 'error'
                  : 'idle'
          "
        />
      </template>

      <template #cell-image="{ row }">
        <DockerLink
          v-if="containerAt(row).image"
          type="Image"
          :server-id="serverId"
          :name="containerAt(row).image"
          :id="containerAt(row).image_id"
        />
        <span v-else class="ak-muted">—</span>
      </template>

      <template #cell-ports="{ row }">
        <ContainerPorts
          :ports="containerAt(row).ports ?? []"
          :server-id="serverId"
        />
      </template>
    </DataTable>
  </section>
</template>

<style scoped>
.containers-section {
  display: grid;
  gap: 12px;
  min-width: 0;
}

.cs-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.cs-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 15px;
  font-weight: 650;
}

.cs-title-btn {
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  cursor: pointer;
  font: inherit;
}

.cs-count {
  padding: 0 7px;
  font-size: 11px;
  font-weight: 600;
  color: var(--muted);
  background: var(--panel-3);
  border-radius: 999px;
}

.cs-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.containers-table :deep(.ak-table) {
  min-width: 720px;
}

.containers-table :deep(.ak-table td) {
  white-space: nowrap;
}
</style>
