<script setup lang="ts">
/**
 * The Server's images, with the unused ones flagged and prunable.
 *
 * An image counts as unused when no container references its id; deleting
 * one is only offered for those, the same guard Komodo uses before it lets
 * `DeleteImage` through.
 */
import { computed, ref } from "vue";
import type { Types } from "@/api/komodo-client";
import { DataTable, type DataTableColumn, SearchInput } from "@/ui";
import { useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { fmtBytes } from "@/lib/formatting";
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
  "ListImages",
  () => ({ server: props.id }),
  { refetchInterval: 10_000 },
);

const images = computed(() => data.value ?? []);

const filtered = computed(() => {
  const term = search.value.trim().toLowerCase();
  if (!term) return images.value;
  return images.value.filter((image) =>
    image.name.toLowerCase().includes(term),
  );
});

const rows = computed(
  () => filtered.value as unknown as Record<string, unknown>[],
);

const rowKeys = computed(() =>
  filtered.value.map((image) => dockerSelectKey(props.id, image.name)),
);
useDockerVisibleRows("Image", () => rowKeys.value);
const { selected, setSelected } = useDockerSelection("Image", () =>
  rowKeys.value,
);

const allInUse = computed(
  () => images.value.length > 0 && images.value.every((image) => image.in_use),
);

const columns = computed<DataTableColumn[]>(() => [
  { key: "name", label: t("common.name"), sortable: true },
  { key: "id", label: t("common.id"), width: "140px" },
  { key: "size", label: t("docker.size"), sortable: true, numeric: true, width: "110px" },
]);

function imageAt(row: Record<string, unknown>): Types.ListImagesResponse[number] {
  return row as unknown as Types.ListImagesResponse[number];
}
</script>

<template>
  <section class="docker-panel">
    <header class="panel-toolbar">
      <SearchInput
        v-model="search"
        :placeholder="tr('docker.searchImages')"
      />
      <span class="spacer" />
      <DockerBatchExecutions type="Image" :count="selected.length" />
      <PruneButton v-if="!allInUse" kind="Images" :server-id="id" />
    </header>

    <DataTable
      :columns="columns"
      :rows="rows"
      :loading="isPending"
      :row-key="(row) => String((row as any).name)"
      selectable
      :selected="selected"
      :empty-title="t('docker.noImages')"
      @update:selected="setSelected($event.map(String))"
    >
      <template #cell-name="{ row }">
        <div class="name-cell">
          <DockerLink
            type="Image"
            :server-id="id"
            :name="imageAt(row).name"
            :id="imageAt(row).id"
          />
          <span v-if="!imageAt(row).in_use" class="ak-badge is-sm is-warning">
            {{ tr("docker.unused") }}
          </span>
        </div>
      </template>

      <template #cell-id="{ row }">
        <span class="ak-mono ak-small">{{ (imageAt(row).id ?? "").slice(0, 12) }}</span>
      </template>

      <template #cell-size="{ row }">
        <span>{{ imageAt(row).size ? fmtBytes(imageAt(row).size) : "—" }}</span>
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
