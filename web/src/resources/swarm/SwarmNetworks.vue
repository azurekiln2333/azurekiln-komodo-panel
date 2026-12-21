<script setup lang="ts">
/**
 * Swarm networks (`ListSwarmNetworks`).
 *
 * The original UI has no dedicated Networks table; the panel brief requires
 * one, and Komodo's `ListSwarmNetworks` returns `NetworkListItem[]`.
 */
import { computed } from "vue";
import { Network } from "@/ui/ak-icons";
import type { NetworkListItem } from "@/api/komodo-client/types";
import { useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import SwarmTableSection from "@/components/swarm/SwarmTableSection.vue";
import type { SwarmTableColumn } from "@/components/swarm/SwarmTable.vue";

const props = withDefaults(
  defineProps<{
    swarmId: string;
    search?: string;
    showSearch?: boolean;
  }>(),
  { search: "", showSearch: true },
);

const emit = defineEmits<{ "update:search": [value: string] }>();

const { t } = useI18n();
const networks = useRead("ListSwarmNetworks", () => ({ swarm: props.swarmId }), {
  refetchInterval: 10_000,
});

const rows = computed(() => networks.data.value ?? []);

const filtered = computed(() => {
  const terms = props.search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return rows.value;
  return rows.value.filter((network) => {
    const haystack = [network.name, network.id, network.driver, network.scope, network.ipam_subnet]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
});

const columns = computed<SwarmTableColumn<NetworkListItem>[]>(() => [
  { key: "name", header: t("resources.common.name"), sortable: true, sortValue: (row) => row.name ?? "" },
  { key: "id", header: t("swarm.table.id"), sortable: true, sortValue: (row) => row.id ?? "" },
  { key: "driver", header: t("swarm.table.driver"), sortable: true, sortValue: (row) => row.driver ?? "" },
  { key: "scope", header: t("swarm.table.scope"), sortable: true, sortValue: (row) => row.scope ?? "" },
  {
    key: "ipam_subnet",
    header: t("swarm.table.subnet"),
    sortable: true,
    sortValue: (row) => row.ipam_subnet ?? "",
  },
  {
    key: "attachable",
    header: t("swarm.table.attachable"),
    sortable: true,
    sortValue: (row) => String(!!row.attachable),
  },
  {
    key: "in_use",
    header: t("swarm.table.inUse"),
    sortable: true,
    sortValue: (row) => String(!!row.in_use),
  },
]);

const yesNo = (value: boolean | undefined) => (value ? t("common.yes") : t("common.no"));
const rowKey = (row: NetworkListItem) => row.id ?? row.name ?? "";
</script>

<template>
  <SwarmTableSection
    :title="t('swarm.tabs.networks')"
    :count="rows.length"
    :columns="columns"
    :rows="filtered"
    :row-key="rowKey"
    :search="search"
    :show-search="showSearch"
    :loading="networks.isPending.value"
    :empty-text="t('swarm.noNetworks')"
    @update:search="emit('update:search', $event)"
  >
    <template #icon><Network :size="16" /></template>

    <template #cell-name="{ row }">{{ row.name ?? t("common.unknown") }}</template>
    <template #cell-id="{ row }">
      <span class="ak-mono ak-muted">{{ row.id ?? t("common.unknown") }}</span>
    </template>
    <template #cell-ipam_subnet="{ row }">
      <span class="ak-mono">{{ row.ipam_subnet || t("common.none") }}</span>
    </template>
    <template #cell-attachable="{ row }">{{ yesNo(row.attachable) }}</template>
    <template #cell-in_use="{ row }">{{ yesNo(row.in_use) }}</template>
  </SwarmTableSection>
</template>

<style scoped>
.ak-mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, monospace);
  font-size: 0.86em;
}
.ak-muted {
  color: var(--muted);
}
</style>
