<script setup lang="ts">
/**
 * Servers list table — Standard view.
 *
 * Columns mirror Komodo's: name, resource count (`GetServerResourceCounts`),
 * region, Periphery version, state, tags. Sorting is server-side when the
 * parent passes `onServerSort` (the list can be paginated), and the count
 * column is never sortable because Core doesn't know it.
 */
import { computed } from "vue";
import { Types } from "@/api/komodo-client";
import { DataTable, type DataTableColumn, type DataTableSort } from "@/ui";
import { RouterLink } from "vue-router";
import { useI18n } from "@/i18n";
import ServerVersion from "../ServerVersion.vue";
import ServerStateBadge from "../ServerStateBadge.vue";
import Tags from "./ServerTags.vue";
import { useServerResourceCounts } from "./resource-counts";
import { tr } from "../labels";

const props = withDefaults(
  defineProps<{
    resources: Types.ServerListItem[];
    /** Provided when the parent sorts on the server. */
    onServerSort?: (sort: { sort_by?: string; sort_desc?: boolean }) => void;
    sort?: DataTableSort | null;
    disableSorting?: boolean;
  }>(),
  { disableSorting: false },
);

const emit = defineEmits<{
  (e: "update:sort", sort: DataTableSort | null): void;
}>();

const { t } = useI18n();

const counts = useServerResourceCounts(() => props.resources.map((s) => s.id));

const columns = computed<DataTableColumn[]>(() => [
  { key: "Name", label: t("common.name"), sortable: !props.disableSorting },
  {
    key: "Resources",
    label: tr("docker.serverResources"),
    sortable: false,
    numeric: true,
    width: "110px",
  },
  { key: "Region", label: t("resources.server.region"), sortable: !props.disableSorting },
  { key: "Version", label: tr("docker.version"), sortable: !props.disableSorting },
  { key: "State", label: t("resources.server.state"), sortable: !props.disableSorting, width: "150px" },
  { key: "Tags", label: tr("docker.tags"), sortable: false },
]);

const rows = computed(() => props.resources as unknown as Record<string, unknown>[]);

function serverAt(row: Record<string, unknown>): Types.ServerListItem {
  return row as unknown as Types.ServerListItem;
}

/** Map the DataTable header key onto Core's `ServerSortBy` value. */
function onSort(sort: DataTableSort | null) {
  emit("update:sort", sort);
  if (props.onServerSort) {
    props.onServerSort(
      sort
        ? { sort_by: sort.key, sort_desc: sort.desc }
        : { sort_by: undefined, sort_desc: undefined },
    );
  }
}
</script>

<template>
  <DataTable
    :columns="columns"
    :rows="rows"
    :sort="sort ?? null"
    :manual-sort="!!onServerSort"
    :row-key="(row) => String((row as any).id)"
    :empty-title="tr('docker.noServers')"
    @update:sort="onSort"
  >
    <template #cell-Name="{ row }">
      <RouterLink :to="`/servers/${serverAt(row).id}`" class="server-link">
        {{ serverAt(row).name }}
      </RouterLink>
    </template>

    <template #cell-Resources="{ row }">
      <span class="ak-mono ak-small">{{ counts?.[serverAt(row).id] ?? 0 }}</span>
    </template>

    <template #cell-Region="{ row }">
      <span>{{ serverAt(row).info.region || "—" }}</span>
    </template>

    <template #cell-Version="{ row }">
      <ServerVersion :id="serverAt(row).id" />
    </template>

    <template #cell-State="{ row }">
      <ServerStateBadge :id="serverAt(row).id" />
    </template>

    <template #cell-Tags="{ row }">
      <Tags :tag-ids="serverAt(row).tags ?? []" />
    </template>
  </DataTable>
</template>

<style scoped>
.server-link {
  color: var(--accent);
  text-decoration: none;
  font-weight: 600;
}

.server-link:hover {
  text-decoration: underline;
}
</style>
