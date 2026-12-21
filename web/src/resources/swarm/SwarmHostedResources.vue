<script setup lang="ts">
/**
 * Deployments targeting this Swarm (Komodo Stacks & Deployments).
 *
 * Mirrors `komodo-main/ui/src/resources/swarm/resources.tsx`: both tables are
 * queried by `specific.swarm_ids`, so a Stack / Deployment hosted on this
 * Swarm is reachable from the Swarm page.
 */
import { computed } from "vue";
import { Boxes, Rocket } from "@/ui/ak-icons";
import { useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { StatusBadge } from "@/ui";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import SwarmTableSection from "@/components/swarm/SwarmTableSection.vue";
import type { SwarmTableColumn } from "@/components/swarm/SwarmTable.vue";

const props = defineProps<{ swarmId: string }>();

const { t } = useI18n();

interface Row {
  id: string;
  name: string;
  info?: { state?: string; status?: string; image?: string };
}

const stacks = useRead(
  "ListStacks",
  () => ({ query: { specific: { swarm_ids: [props.swarmId] } }, limit: 0 }),
  { refetchInterval: 15_000 },
);
const deployments = useRead(
  "ListDeployments",
  () => ({ query: { specific: { swarm_ids: [props.swarmId] } }, limit: 0 }),
  { refetchInterval: 15_000 },
);

const stackRows = computed<Row[]>(() => (stacks.data.value ?? []) as Row[]);
const deploymentRows = computed<Row[]>(() => (deployments.data.value ?? []) as Row[]);

const columns = computed<SwarmTableColumn<Row>[]>(() => [
  { key: "name", header: t("resources.common.name"), sortable: true, sortValue: (row) => row.name },
  {
    key: "state",
    header: t("resources.common.state"),
    sortable: true,
    sortValue: (row) => row.info?.state ?? "",
  },
]);

const deploymentColumns = computed<SwarmTableColumn<Row>[]>(() => [
  { key: "name", header: t("resources.common.name"), sortable: true, sortValue: (row) => row.name },
  {
    key: "image",
    header: t("resources.deployment.image"),
    sortable: true,
    sortValue: (row) => row.info?.image ?? "",
  },
  {
    key: "state",
    header: t("resources.common.state"),
    sortable: true,
    sortValue: (row) => row.info?.state ?? "",
  },
]);

const rowKey = (row: Row) => row.id;
</script>

<template>
  <div class="swarm-resources">
    <SwarmTableSection
      :title="t('nav.resources.stacks')"
      :count="stackRows.length"
      :columns="columns"
      :rows="stackRows"
      :row-key="rowKey"
      :show-search="false"
      :loading="stacks.isPending.value"
      :empty-text="t('resources.common.noResources')"
    >
      <template #icon><Boxes :size="16" /></template>
      <template #cell-name="{ row }">
        <ResourceLink type="Stack" :id="row.id" />
      </template>
      <template #cell-state="{ row }">
        <StatusBadge :label="row.info?.state ?? t('common.unknown')" />
      </template>
    </SwarmTableSection>

    <SwarmTableSection
      :title="t('nav.resources.deployments')"
      :count="deploymentRows.length"
      :columns="deploymentColumns"
      :rows="deploymentRows"
      :row-key="rowKey"
      :show-search="false"
      :loading="deployments.isPending.value"
      :empty-text="t('resources.common.noResources')"
    >
      <template #icon><Rocket :size="16" /></template>
      <template #cell-name="{ row }">
        <ResourceLink type="Deployment" :id="row.id" />
      </template>
      <template #cell-image="{ row }">
        <span class="ak-mono ak-muted">{{ row.info?.image ?? t("common.unknown") }}</span>
      </template>
      <template #cell-state="{ row }">
        <StatusBadge :label="row.info?.state ?? t('common.unknown')" />
      </template>
    </SwarmTableSection>
  </div>
</template>

<style scoped>
.swarm-resources {
  display: flex;
  flex-direction: column;
  gap: 28px;
}
.ak-mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, monospace);
  font-size: 0.86em;
}
.ak-muted {
  color: var(--muted);
}
</style>
