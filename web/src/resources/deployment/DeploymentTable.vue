<script setup lang="ts">
/**
 * Deployments table (`ListDeployments`): name (+ update badge), image or
 * linked Build, host (Server or Swarm), state, tags.
 *
 * Mirrors `komodo-main/ui/src/resources/deployment/table.tsx`.
 */
import { computed } from "vue";
import { Image as ImageIcon } from "lucide-vue-next";
import type { DeploymentListItem } from "@/api/komodo-client/types";
import { useI18n } from "@/i18n";
import { StatusBadge, type StatusTone } from "@/ui";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import ResourceTags from "@/resources/shared/ResourceTags.vue";
import SwarmTableSection from "@/components/swarm/SwarmTableSection.vue";
import { deploymentStateIntention } from "@/resources/deployment/deployment-color";
import { fmtDeploymentImage } from "@/resources/deployment/docker-image";
import DeploymentUpdateAvailableBadge from "@/resources/deployment/DeploymentUpdateAvailableBadge.vue";
import type { SwarmTableColumn } from "@/components/swarm/SwarmTable.vue";

const props = withDefaults(
  defineProps<{
    resources: DeploymentListItem[];
    loading?: boolean;
  }>(),
  { loading: false },
);

const emit = defineEmits<{
  "server-sort": [sort: { sortBy?: string; sortDesc?: boolean }];
}>();

const { t } = useI18n();

void props;

function stateTone(state: string | undefined, updateAvailable: boolean): StatusTone {
  switch (deploymentStateIntention(state, updateAvailable)) {
    case "Good":
      return "running";
    case "Warning":
      return "warning";
    case "Critical":
      return "error";
    default:
      return "unknown";
  }
}

const columns = computed<SwarmTableColumn<DeploymentListItem>[]>(() => [
  {
    key: "Name",
    header: t("resources.common.name"),
    sortable: true,
    sortValue: (row) => row.name ?? "",
  },
  {
    key: "Image",
    header: t("resources.deployment.image"),
    sortable: true,
    sortValue: (row) => row.info.image ?? "",
  },
  {
    key: "Host",
    header: t("resources.deployment.host"),
    sortable: true,
    sortValue: (row) => row.info.swarm_id || row.info.server_id || "",
  },
  {
    key: "State",
    header: t("resources.common.state"),
    sortable: true,
    sortValue: (row) => row.info.state ?? "",
  },
  {
    key: "Tags",
    header: t("resources.common.tags"),
    sortable: true,
    sortValue: (row) => (row.tags ?? []).join(","),
  },
]);

const rowKey = (row: DeploymentListItem) => row.id;

const imageLabel = (row: DeploymentListItem) =>
  row.info.build_id
    ? undefined
    : fmtDeploymentImage(row.info.image ?? "", undefined, false);
</script>

<template>
  <SwarmTableSection
    :title="t('nav.resources.deployments')"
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
      <span class="deploy-table__name">
        <ResourceLink type="Deployment" :id="row.id" />
        <DeploymentUpdateAvailableBadge :id="row.id" />
      </span>
    </template>
    <template #cell-Image="{ row }">
      <ResourceLink v-if="row.info.build_id" type="Build" :id="row.info.build_id" />
      <span v-else class="deploy-table__image">
        <ImageIcon :size="14" />
        {{ imageLabel(row) ?? t("common.na") }}
      </span>
    </template>
    <template #cell-Host="{ row }">
      <ResourceLink v-if="row.info.swarm_id" type="Swarm" :id="row.info.swarm_id" />
      <ResourceLink v-else type="Server" :id="row.info.server_id" />
    </template>
    <template #cell-State="{ row }">
      <StatusBadge
        :label="row.info.state"
        :tone="stateTone(row.info.state, !!row.info.update_available)"
      />
    </template>
    <template #cell-Tags="{ row }">
      <ResourceTags type="Deployment" :id="row.id" :tags="row.tags ?? []" />
    </template>
  </SwarmTableSection>
</template>

<style scoped>
.deploy-table__name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.deploy-table__image {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--text-2);
  font-size: 0.86rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.muted {
  color: var(--muted);
}
</style>