<script setup lang="ts">
/**
 * A table of Swarm services.
 *
 * Mirrors `komodo-main/ui/src/components/swarm/services-section.tsx`.
 */
import { computed } from "vue";
import { Layers } from "lucide-vue-next";
import type { SwarmServiceListItem } from "@/api/komodo-client/types";
import { useI18n } from "@/i18n";
import { StatusBadge } from "@/ui";
import SwarmResourceLink from "@/components/swarm/SwarmResourceLink.vue";
import SwarmTableSection from "@/components/swarm/SwarmTableSection.vue";
import { swarmStateIntention } from "@/components/swarm/color";
import { intentionTone } from "@/components/swarm/tone";
import { fmtDateTime } from "@/lib/formatting";
import type { SwarmTableColumn } from "@/components/swarm/SwarmTable.vue";

const props = withDefaults(
  defineProps<{
    id: string;
    services: SwarmServiceListItem[];
    title?: string;
    search?: string;
    showSearch?: boolean;
  }>(),
  { title: undefined, search: "", showSearch: true },
);

const emit = defineEmits<{ "update:search": [value: string] }>();

const { t } = useI18n();

const filtered = computed(() => {
  const terms = props.search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return props.services;
  return props.services.filter((service) => {
    const haystack = [service.Name, service.ID, service.Image, service.Stack]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
});

const columns = computed<SwarmTableColumn<SwarmServiceListItem>[]>(() => [
  {
    key: "Name",
    header: t("resources.common.name"),
    sortable: true,
    sortValue: (row) => row.Name ?? "",
  },
  {
    key: "State",
    header: t("swarm.table.state"),
    sortable: true,
    sortValue: (row) => row.State ?? "",
  },
  {
    key: "Image",
    header: t("resources.deployment.image"),
    sortable: true,
    sortValue: (row) => row.Image ?? "",
  },
  {
    key: "Replicas",
    header: t("swarm.table.replicas"),
    sortable: true,
    sortValue: (row) => `${row.RunningTasks ?? 0}/${row.Replicas ?? 0}`,
  },
  { key: "ID", header: t("swarm.table.id"), sortable: true, sortValue: (row) => row.ID ?? "" },
  {
    key: "UpdatedAt",
    header: t("common.updated"),
    sortable: true,
    sortValue: (row) => row.UpdatedAt ?? "",
  },
]);

const serviceKey = (row: SwarmServiceListItem) => row.Name ?? row.ID ?? "";
</script>

<template>
  <SwarmTableSection
    :title="title ?? t('swarm.tabs.services')"
    :count="services.length"
    :columns="columns"
    :rows="filtered"
    :row-key="serviceKey"
    :search="search"
    :show-search="showSearch"
    :empty-text="t('swarm.noServices')"
    @update:search="emit('update:search', $event)"
  >
    <template #icon><Layers :size="16" /></template>

    <template #cell-Name="{ row }">
      <SwarmResourceLink type="Service" :swarm-id="id" :resource-id="row.Name" :name="row.Name" />
    </template>
    <template #cell-State="{ row }">
      <StatusBadge
        :label="row.State ?? t('common.unknown')"
        :tone="intentionTone(swarmStateIntention(row.State))"
      />
    </template>
    <template #cell-Image="{ row }">
      <span class="mono muted">{{ row.Image ?? t("common.unknown") }}</span>
    </template>
    <template #cell-Replicas="{ row }">
      <span class="mono">{{ row.RunningTasks ?? 0 }}/{{ row.Replicas ?? 0 }}</span>
    </template>
    <template #cell-ID="{ row }">
      <span class="mono muted">{{ row.ID ?? t("common.unknown") }}</span>
    </template>
    <template #cell-UpdatedAt="{ row }">{{ fmtDateTime(row.UpdatedAt) }}</template>
  </SwarmTableSection>
</template>

<style scoped>
.mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, monospace);
  font-size: 0.86em;
}
.muted {
  color: var(--muted);
}
</style>
