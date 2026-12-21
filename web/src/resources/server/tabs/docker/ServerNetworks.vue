<script setup lang="ts">
/**
 * The Server's Docker networks, with CreateNetwork and pruning.
 *
 * Docker's three built-in networks (`none`, `host`, `bridge`) are shown but
 * never selectable: Core refuses to delete them, so arming a checkbox on one
 * only produces a red toast.
 */
import { computed, ref } from "vue";
import type { Types } from "@/api/komodo-client";
import { Button, DataTable, type DataTableColumn, SearchInput } from "@/ui";
import { useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import DockerLink from "@/components/docker/DockerLink.vue";
import PruneButton from "@/components/docker/PruneButton.vue";
import DockerBatchExecutions from "@/components/docker/DockerBatchExecutions.vue";
import {
  useDockerSelection,
  useDockerVisibleRows,
  dockerSelectKey,
} from "@/components/docker/selection";
import CreateNetworkModal from "./CreateNetworkModal.vue";
import { tr } from "../../labels";

const props = defineProps<{ id: string }>();

const { t } = useI18n();

const search = ref("");
const createOpen = ref(false);

const { data, isPending } = useRead(
  "ListNetworks",
  () => ({ server: props.id }),
  { refetchInterval: 10_000 },
);

/** Docker's own networks: listed, never deletable. */
const SYSTEM_NETWORKS = new Set(["none", "host", "bridge"]);

const networks = computed(() => data.value ?? []);

const filtered = computed(() => {
  const term = search.value.trim().toLowerCase();
  if (!term) return networks.value;
  return networks.value.filter((network) =>
    (network.name ?? "").toLowerCase().includes(term),
  );
});

const rows = computed(
  () => filtered.value as unknown as Record<string, unknown>[],
);

/** Only custom networks can be selected: the system ones can't be deleted. */
const rowKeys = computed(() =>
  filtered.value
    .filter((network) => !!network.name && !SYSTEM_NETWORKS.has(network.name))
    .map((network) => dockerSelectKey(props.id, network.name)),
);
useDockerVisibleRows("Network", () => rowKeys.value);
const { selected, setSelected } = useDockerSelection("Network", () =>
  rowKeys.value,
);

/** Networks in use by nothing, ignoring the always-present system ones. */
const allInUse = computed(() =>
  networks.value.every((network) =>
    !network.name
      ? true
      : SYSTEM_NETWORKS.has(network.name)
        ? true
        : network.in_use,
  ),
);

const columns = computed<DataTableColumn[]>(() => [
  { key: "name", label: t("common.name"), sortable: true },
  { key: "driver", label: tr("docker.driver"), sortable: true, width: "130px" },
  { key: "scope", label: tr("docker.scope"), sortable: true, width: "110px" },
  {
    key: "attachable",
    label: tr("docker.attachable"),
    sortable: true,
    width: "120px",
  },
  { key: "ipam_driver", label: tr("docker.ipamDriver"), hideOnSmall: true },
]);

function networkAt(row: Record<string, unknown>): Types.ListNetworksResponse[number] {
  return row as unknown as Types.ListNetworksResponse[number];
}

function isSystem(name: string | undefined) {
  return !!name && SYSTEM_NETWORKS.has(name);
}

function yesNo(value: boolean | undefined) {
  if (value === undefined) return "—";
  return value ? t("common.yes") : t("common.no");
}
</script>

<template>
  <section class="docker-panel">
    <header class="panel-toolbar">
      <SearchInput v-model="search" :placeholder="tr('docker.searchNetworks')" />
      <span class="spacer" />
      <Button variant="primary" @click="createOpen = true">
        <template #icon-left>
          <svg
            class="ak-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
        </template>
        {{ tr("docker.createNetwork") }}
      </Button>
      <DockerBatchExecutions type="Network" :count="selected.length" />
      <PruneButton v-if="!allInUse" kind="Networks" :server-id="id" />
    </header>

    <DataTable
      :columns="columns"
      :rows="rows"
      :loading="isPending"
      :row-key="(row) => String((row as any).name)"
      selectable
      :selected="selected"
      :empty-title="t('docker.noNetworks')"
      @update:selected="setSelected($event.map(String))"
    >
      <template #cell-name="{ row }">
        <div class="name-cell">
          <DockerLink
            type="Network"
            :server-id="id"
            :name="networkAt(row).name"
          />
          <span v-if="isSystem(networkAt(row).name)" class="ak-badge is-sm">
            {{ tr("docker.systemNetwork") }}
          </span>
          <span
            v-else-if="!networkAt(row).in_use"
            class="ak-badge is-sm is-warning"
          >
            {{ tr("docker.unused") }}
          </span>
        </div>
      </template>

      <template #cell-driver="{ row }">
        {{ networkAt(row).driver || "—" }}
      </template>

      <template #cell-scope="{ row }">
        {{ networkAt(row).scope || "—" }}
      </template>

      <template #cell-attachable="{ row }">
        {{ yesNo(networkAt(row).attachable) }}
      </template>

      <template #cell-ipam_driver="{ row }">
        {{ networkAt(row).ipam_driver || "—" }}
      </template>
    </DataTable>

    <CreateNetworkModal v-model:open="createOpen" :server-id="id" />
  </section>
</template>

<style scoped>
.docker-panel {
  display: grid;
  gap: 12px;
  min-width: 0;
}

.panel-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.spacer {
  flex: 1 1 auto;
}

.name-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
</style>
