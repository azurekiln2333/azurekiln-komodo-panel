<script setup lang="ts">
/**
 * `/containers` — every container across every Server the user can read.
 *
 * Core paginates and sorts this list itself (`ListAllContainers` takes
 * `page`, `sort_by` and `sort_desc`), so the table uses `manualSort` and
 * passes the chosen sort up. Any change of filter or sort resets the page
 * to 0, otherwise the query points past the last page and comes back
 * empty.
 */
import { computed, ref, watch } from "vue";
import { Types } from "@/api/komodo-client";
import {
  Button,
  DataTable,
  ListPagination,
  PageFrame,
  SearchInput,
  Segmented,
  StatusBadge,
  type DataTableColumn,
  type DataTableSort,
} from "@/ui";
import {
  useRead,
  useDebouncedTermSearch,
  useTagsFilter,
} from "@/lib/hooks";
import { fmtContainerState } from "@/lib/formatting";
import { containerStateIntention } from "@/lib/color";
import { tf } from "@/lib/i18n-fallback";
import { useI18n } from "@/i18n";
import TagsFilter from "@/components/common/TagsFilter.vue";
import AllStackServicesPanel from "@/components/docker/AllStackServicesPanel.vue";
import ResourceMultiSelector from "@/resources/shared/ResourceMultiSelector.vue";
import DockerLink from "@/components/docker/DockerLink.vue";
import ContainerPorts from "@/components/docker/ContainerPorts.vue";
import DockerBatchExecutions from "@/components/docker/DockerBatchExecutions.vue";
import {
  useDockerSelection,
  useDockerVisibleRows,
  dockerSelectKey,
} from "@/components/docker/selection";

defineOptions({ name: "ContainersPage" });

const { t } = useI18n();

/** The page's two segments: bare containers, or every Stack service. */
const view = ref<"Container" | "StackService">("Container");
const viewOptions = computed(() => [
  {
    value: "Container",
    label: tf("stackServices.viewContainers", "Containers"),
  },
  {
    value: "StackService",
    label: tf("stackServices.viewServices", "Stack services"),
  },
]);

/** Core's `default_pagination_limit`. */
const PAGE_SIZE = 50;

const page = ref(0);
const selectedServers = ref<string[]>([]);
const sort = ref<DataTableSort | null>(null);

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

/** Server-side sort keys: exactly Core's `ContainerSortBy`. */
const SORT_KEYS = Object.values(Types.ContainerSortBy) as string[];

watch(
  () => [
    selectedServers.value,
    [...tags.value],
    sort.value?.key,
    sort.value?.desc,
  ],
  () => {
    page.value = 0;
  },
);

const params = computed(() => ({
  terms: terms.value,
  servers: selectedServers.value,
  tags: tags.value,
  page: page.value,
  sort_by:
    sort.value && SORT_KEYS.includes(sort.value.key)
      ? (sort.value.key as Types.ContainerSortBy)
      : undefined,
  sort_desc: sort.value?.desc,
}));

const { data, isPending, isFetching } = useRead(
  "ListAllContainers",
  params,
  {
    refetchInterval: 15_000,
    // Keep the current rows on screen while the next page loads.
    placeholderData: "keepPrevious",
  },
);

const containers = computed<readonly Types.ContainerListItem[]>(
  () => data.value ?? [],
);
const rows = computed(
  () => containers.value as unknown as Record<string, unknown>[],
);

/** Rows of this page only: selection never spans pages or filters. */
const rowKeys = computed(() =>
  containers.value.map((container) =>
    dockerSelectKey(container.server_id, container.name),
  ),
);

useDockerVisibleRows("Container", () => rowKeys.value);
const { selected, setSelected } = useDockerSelection("Container", () =>
  rowKeys.value,
);

const columns = computed<DataTableColumn[]>(() => [
  { key: "name", label: t("common.name"), sortable: true, width: "18%" },
  { key: "server_id", label: t("nav.servers"), sortable: true, width: "12%" },
  { key: "state", label: t("docker.state"), sortable: true, width: "200px" },
  { key: "image", label: t("docker.image"), sortable: true, width: "20%" },
  { key: "ports", label: t("docker.ports"), width: "15%", hideOnSmall: true },
  { key: "volumes", label: t("docker.volumes"), width: "20%", hideOnSmall: true },
]);

function containerAt(row: Record<string, unknown>): Types.ContainerListItem {
  return row as unknown as Types.ContainerListItem;
}

function toneOf(
  state?: Types.ContainerStateStatusEnum,
  health?: Types.HealthStatusEnum,
) {
  switch (containerStateIntention(state, health)) {
    case "Good":
      return "running" as const;
    case "Warning":
      return "warning" as const;
    case "Critical":
      return "error" as const;
    case "Neutral":
      return "idle" as const;
    default:
      return "unknown" as const;
  }
}

/** A full page means there may be one more; Core sends no total. */
const hasNextPage = computed(() => containers.value.length >= PAGE_SIZE);
</script>

<template>
  <PageFrame
    :title="t('docker.containers')"
    :subtitle="t('docker.description')"
  >
    <Segmented
      :model-value="view"
      :options="viewOptions"
      :aria-label="tf('stackServices.view', 'View')"
      @update:model-value="(v) => (view = v as 'Container' | 'StackService')"
    />

    <AllStackServicesPanel v-if="view === 'StackService'" />

    <template v-else>
      <div class="toolbar">
      <ResourceMultiSelector
        type="Server"
        :model-value="selectedServers"
        @update:model-value="selectedServers = $event"
      />
      <DockerBatchExecutions type="Container" :count="selected.length" />
      <SearchInput
        :model-value="search"
        :placeholder="t('docker.searchContainers')"
        @update:model-value="setSearch"
      />
      <TagsFilter :model-value="tags" @update:model-value="setTagFilter" />
      <span class="toolbar-spacer" />
      <Button v-if="isFetching" variant="ghost" size="sm" disabled>
        {{ t("common.refreshing") }}
      </Button>
      <ListPagination
        :page="page"
        :page-size="PAGE_SIZE"
        :has-next-page="hasNextPage"
        @update:page="page = $event"
      />
    </div>

    <DataTable
      class="containers-table"
      v-model:sort="sort"
      :columns="columns"
      :rows="rows"
      :loading="isPending"
      manual-sort
      :row-key="(row) => String(row.name) + '@' + String(row.server_id)"
      selectable
      :selected="selected"
      :empty-title="t('docker.noContainers')"
      @update:selected="(keys) => setSelected(keys.map(String))"
    >
      <template #cell-name="{ row }">
        <DockerLink
          type="Container"
          :server-id="containerAt(row).server_id ?? ''"
          :name="containerAt(row).name"
        />
      </template>

      <template #cell-server_id="{ row }">
        <RouterLink
          v-if="containerAt(row).server_id"
          :to="`/servers/${containerAt(row).server_id}`"
          class="docker-server-link"
        >
          {{ containerAt(row).server_name ?? containerAt(row).server_id }}
        </RouterLink>
        <span v-else class="ak-muted">—</span>
      </template>

      <template #cell-state="{ row }">
        <StatusBadge
          :label="
            fmtContainerState(containerAt(row).state, containerAt(row).health) ??
            ''
          "
          :tone="toneOf(containerAt(row).state, containerAt(row).health)"
        />
      </template>

      <template #cell-image="{ row }">
        <div v-if="containerAt(row).image" class="cell-image">
          <DockerLink
            type="Image"
            :server-id="containerAt(row).server_id ?? ''"
            :name="containerAt(row).image"
            :id="containerAt(row).image_id"
          />
        </div>
        <span v-else class="ak-muted">—</span>
      </template>

      <template #cell-ports="{ row }">
        <ContainerPorts
          :ports="containerAt(row).ports ?? []"
          :server-id="containerAt(row).server_id"
        />
      </template>

      <template #cell-volumes="{ row }">
        <div v-if="containerAt(row).volumes?.length" class="vol-list">
          <DockerLink
            v-for="volume in containerAt(row).volumes"
            :key="volume"
            type="Volume"
            :server-id="containerAt(row).server_id ?? ''"
            :name="volume"
          />
        </div>
        <span v-else class="ak-muted">—</span>
      </template>
    </DataTable>
    </template>
  </PageFrame>
</template>

<style scoped>
.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.toolbar-spacer {
  flex: 1 1 auto;
}

/* Wide table scrolls inside `.ak-table-scroll`; keep server names and other
 * cell text on one line so narrow viewports scroll horizontally instead of
 * breaking a name one letter per line. */
.containers-table :deep(.ak-table) {
  min-width: 960px;
}

.containers-table :deep(.ak-table td) {
  white-space: nowrap;
}

.docker-server-link {
  color: var(--accent);
  text-decoration: none;
  white-space: nowrap;
}

.docker-server-link:hover {
  text-decoration: underline;
}

.vol-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
}

/* DockerLink caps its name at 260px; inside a table cell that would push
 * the image and volume columns wider than their column. Let it ellipsis
 * at the cell width instead. */
.vol-list :deep(.docker-link),
.cell-image :deep(.docker-link) {
  max-width: 100%;
}

.vol-list :deep(.docker-link-name),
.cell-image :deep(.docker-link-name) {
  min-width: 0;
  max-width: 100%;
}

.cell-image {
  min-width: 0;
  max-width: 100%;
}
</style>
