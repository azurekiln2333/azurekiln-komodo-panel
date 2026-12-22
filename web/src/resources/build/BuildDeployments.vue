<template>
  <div class="ak-config-layout">
    <CfgGroup :label="t('resources.build.deployments.title')" with-border>
      <DataTable
        :columns="columns"
        :rows="rows"
        row-key="id"
        :loading="loading"
        :empty-title="t('resources.build.deployments.empty')"
        :label="t('resources.build.deployments.title')"
      >
        <template #cell-name="{ row }">
          <ResourceLink type="Deployment" :id="(row as DeploymentRow).id" />
        </template>
        <template #cell-state="{ row }">
          <span class="ak-small">{{ (row as DeploymentRow).state }}</span>
        </template>
      </DataTable>
    </CfgGroup>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRead } from "@/lib/hooks";
import { DataTable, type DataTableColumn } from "@/ui";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import CfgGroup from "./CfgGroup.vue";
import { useResourceT } from "./use-resource-t";

/** Deployments whose image comes from this Build. */
const props = defineProps<{ id: string }>();
const t = useResourceT();

const deploymentsResponse = useRead("ListDeployments", () => ({
  query: { specific: { build_ids: [props.id] } },
}));
const deployments = computed(() => deploymentsResponse.data.value ?? []);
const loading = computed(() => !!deploymentsResponse.isPending?.value);

interface DeploymentRow {
  id: string;
  name: string;
  state: string;
  [key: string]: unknown;
}

const columns = computed<DataTableColumn[]>(() => [
  { key: "name", label: t("resources.common.name") },
  { key: "state", label: t("resources.common.state") },
]);

const rows = computed<DeploymentRow[]>(() =>
  deployments.value.map((deployment) => ({
    id: deployment.id,
    name: deployment.name,
    state: deployment.info?.state ?? t("resources.common.unknown"),
  })),
);
</script>
