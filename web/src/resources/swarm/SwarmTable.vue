<script setup lang="ts">
/**
 * Swarm list table (`ListSwarms`): name, state, tags.
 *
 * Mirrors `komodo-main/ui/src/resources/swarm/table.tsx`.
 */
import { computed } from "vue";
import type { SwarmListItem } from "@/api/komodo-client/types";
import { useI18n } from "@/i18n";
import { StatusBadge } from "@/ui";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import ResourceTags from "@/resources/shared/ResourceTags.vue";
import SwarmTableSection from "@/components/swarm/SwarmTableSection.vue";
import { swarmStateIntention } from "@/components/swarm/color";
import { intentionTone } from "@/components/swarm/tone";
import type { SwarmTableColumn } from "@/components/swarm/SwarmTable.vue";

const props = withDefaults(
  defineProps<{
    resources: SwarmListItem[];
    loading?: boolean;
  }>(),
  { loading: false },
);
void props;

const emit = defineEmits<{
  "server-sort": [sort: { sortBy?: string; sortDesc?: boolean }];
}>();

const { t } = useI18n();

const columns = computed<SwarmTableColumn<SwarmListItem>[]>(() => [
  {
    key: "Name",
    header: t("resources.common.name"),
    sortable: true,
    sortValue: (row) => row.name ?? "",
  },
  {
    key: "State",
    header: t("resources.common.state"),
    sortable: true,
    sortValue: (row) => row.info?.state ?? "",
  },
  {
    key: "Servers",
    header: t("resources.swarm.managers"),
    sortable: true,
    sortValue: (row) => row.info?.server_ids?.length ?? 0,
  },
  { key: "Tags", header: t("resources.common.tags"), sortable: true, sortValue: (row) => (row.tags ?? []).join(",") },
]);

const rowKey = (row: SwarmListItem) => row.id;
</script>

<template>
  <SwarmTableSection
    :title="t('nav.resources.swarms')"
    :count="resources.length"
    :columns="columns"
    :rows="resources"
    :row-key="rowKey"
    :show-search="false"
    :loading="loading"
    manual-sort
    :empty-text="t('resources.common.noResources')"
    @server-sort="emit('server-sort', $event)"
  >
    <template #cell-Name="{ row }">
      <ResourceLink type="Swarm" :id="row.id" />
    </template>
    <template #cell-State="{ row }">
      <StatusBadge
        :label="row.info?.state ?? t('common.unknown')"
        :tone="intentionTone(swarmStateIntention(row.info?.state))"
      />
    </template>
    <template #cell-Servers="{ row }">
      <span class="ak-mono">{{ row.info?.server_ids?.length ?? 0 }}</span>
    </template>
    <template #cell-Tags="{ row }">
      <ResourceTags type="Swarm" :id="row.id" :tags="row.tags ?? []" />
    </template>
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
