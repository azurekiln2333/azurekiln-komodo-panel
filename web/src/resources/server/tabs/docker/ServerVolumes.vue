<script setup lang="ts">
/**
 * The Server's Docker volumes, with unused ones flagged and prunable.
 */
import { computed, ref } from "vue";
import type { Types } from "@/api/komodo-client";
import { DataTable, type DataTableColumn, SearchInput } from "@/ui";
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
import { tr } from "../../labels";

const props = defineProps<{ id: string }>();

const { t } = useI18n();

const search = ref("");

const { data, isPending } = useRead(
  "ListVolumes",
  () => ({ server: props.id }),
  { refetchInterval: 10_000 },
);

const volumes = computed(() => data.value ?? []);

const filtered = computed(() => {
  const term = search.value.trim().toLowerCase();
  if (!term) return volumes.value;
  return volumes.value.filter((volume) =>
    volume.name.toLowerCase().includes(term),
  );
});

const rows = computed(
  () => filtered.value as unknown as Record<string, unknown>[],
);

const rowKeys = computed(() =>
  filtered.value.map((volume) => dockerSelectKey(props.id, volume.name)),
);
useDockerVisibleRows("Volume", () => rowKeys.value);
const { selected, setSelected } = useDockerSelection("Volume", () =>
  rowKeys.value,
);

const allInUse = computed(
  () => volumes.value.length > 0 && volumes.value.every((volume) => volume.in_use),
);

const columns = computed<DataTableColumn[]>(() => [
  { key: "name", label: t("common.name"), sortable: true },
  { key: "driver", label: tr("docker.driver"), sortable: true, width: "130px" },
  { key: "scope", label: tr("docker.scope"), sortable: true, width: "110px" },
]);

function volumeAt(row: Record<string, unknown>): Types.ListVolumesResponse[number] {
  return row as unknown as Types.ListVolumesResponse[number];
}
</script>

<template>
  <section class="docker-panel">
    <header class="panel-toolbar">
      <SearchInput v-model="search" :placeholder="tr('docker.searchVolumes')" />
      <span class="spacer" />
      <DockerBatchExecutions type="Volume" :count="selected.length" />
      <PruneButton v-if="!allInUse" kind="Volumes" :server-id="id" />
    </header>

    <DataTable
      :columns="columns"
      :rows="rows"
      :loading="isPending"
      :row-key="(row) => String((row as any).name)"
      selectable
      :selected="selected"
      :empty-title="t('docker.noVolumes')"
      @update:selected="setSelected($event.map(String))"
    >
      <template #cell-name="{ row }">
        <div class="name-cell">
          <DockerLink
            type="Volume"
            :server-id="id"
            :name="volumeAt(row).name"
          />
          <span v-if="!volumeAt(row).in_use" class="ak-badge is-sm is-warning">
            {{ tr("docker.unused") }}
          </span>
        </div>
      </template>

      <template #cell-driver="{ row }">
        {{ volumeAt(row).driver || "—" }}
      </template>

      <template #cell-scope="{ row }">
        {{ volumeAt(row).scope || "—" }}
      </template>
    </DataTable>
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
