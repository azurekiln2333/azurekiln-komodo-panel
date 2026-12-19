<script setup lang="ts">
/**
 * Resources hosted on this Server: its Stacks, Deployments and Repos.
 *
 * Mirrors `komodo-main/ui/src/resources/server/resources.tsx`: each list is
 * queried by `specific.server_ids`, and each row links to the resource page.
 *
 * The links are plain `RouterLink`s rather than the shared `ResourceLink`,
 * because the Server slice owns no cross-resource registry: this table
 * already has the name from the list it queried, so it needs nothing but the
 * path. `Builds` / `Builders` are not listed — Core has no
 * `server_ids` filter for them (a Build's builder is where it runs).
 */
import { computed } from "vue";
import { RouterLink } from "vue-router";
import { Boxes, GitBranch, Rocket } from "lucide-vue-next";
import { SectionCard, DataTable, type DataTableColumn, EmptyState } from "@/ui";
import { useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";

const props = defineProps<{ id: string }>();

const { t } = useI18n();

const stacks = useRead(
  "ListStacks",
  () => ({ query: { specific: { server_ids: [props.id] } }, limit: 0 }),
  { refetchInterval: 20_000 },
);

const deployments = useRead(
  "ListDeployments",
  () => ({ query: { specific: { server_ids: [props.id] } }, limit: 0 }),
  { refetchInterval: 20_000 },
);

const repos = useRead(
  "ListRepos",
  () => ({ query: { specific: { server_ids: [props.id] } }, limit: 0 }),
  { refetchInterval: 20_000 },
);

interface Row {
  id: string;
  name: string;
  sub: string;
}

/** A `Row` is already a plain object: index it so `DataTable` accepts it. */
function asRows(list: Row[]): Array<Record<string, unknown>> {
  return list as unknown as Array<Record<string, unknown>>;
}

function toRows(
  list: ReadonlyArray<{ id: string; name: string; info?: { state?: string; image?: string; branch?: string } }> | undefined,
): Row[] {
  return (list ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    sub: item.info?.state || item.info?.image || item.info?.branch || "",
  }));
}

const stackRows = computed(() => toRows(stacks.data.value));
const deploymentRows = computed(() => toRows(deployments.data.value));
const repoRows = computed(() => toRows(repos.data.value));

/** The same rows, typed for `DataTable`'s index-signature rows prop. */
const stackTable = computed(() => asRows(stackRows.value));
const deploymentTable = computed(() => asRows(deploymentRows.value));
const repoTable = computed(() => asRows(repoRows.value));

const columns = computed<DataTableColumn[]>(() => [
  { key: "name", label: t("common.name"), sortable: true },
  { key: "sub", label: t("common.status"), sortable: true, hideOnSmall: true },
]);

const total = computed(
  () => stackRows.value.length + deploymentRows.value.length + repoRows.value.length,
);

const loading = computed(
  () => stacks.isPending.value || deployments.isPending.value || repos.isPending.value,
);
</script>

<template>
  <EmptyState
    v-if="!loading && total === 0"
    :title="t('resources.empty')"
    :message="t('resources.emptyHint')"
  />

  <div v-else class="server-resources">
    <SectionCard :title="t('nav.stacks')" :loading="stacks.isPending.value">
      <template #icon><Boxes :size="16" /></template>
      <DataTable
        :columns="columns"
        :rows="stackTable"
        :row-key="(row) => String(row.id)"
        :empty-title="t('common.empty')"
      >
        <template #cell-name="{ row }">
          <RouterLink class="res-link" :to="`/stacks/${row.id}`">
            {{ row.name }}
          </RouterLink>
        </template>
      </DataTable>
    </SectionCard>

    <SectionCard
      :title="t('nav.deployments')"
      :loading="deployments.isPending.value"
    >
      <template #icon><Rocket :size="16" /></template>
      <DataTable
        :columns="columns"
        :rows="deploymentTable"
        :row-key="(row) => String(row.id)"
        :empty-title="t('common.empty')"
      >
        <template #cell-name="{ row }">
          <RouterLink class="res-link" :to="`/deployments/${row.id}`">
            {{ row.name }}
          </RouterLink>
        </template>
      </DataTable>
    </SectionCard>

    <SectionCard :title="t('nav.repos')" :loading="repos.isPending.value">
      <template #icon><GitBranch :size="16" /></template>
      <DataTable
        :columns="columns"
        :rows="repoTable"
        :row-key="(row) => String(row.id)"
        :empty-title="t('common.empty')"
      >
        <template #cell-name="{ row }">
          <RouterLink class="res-link" :to="`/repos/${row.id}`">
            {{ row.name }}
          </RouterLink>
        </template>
      </DataTable>
    </SectionCard>
  </div>
</template>

<style scoped>
.server-resources {
  display: grid;
  gap: 18px;
  min-width: 0;
}

.res-link {
  color: var(--text);
  font-weight: 550;
  text-decoration: none;
}

.res-link:hover {
  color: var(--accent);
  text-decoration: underline;
}
</style>
