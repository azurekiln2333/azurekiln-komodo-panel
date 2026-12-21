<script setup lang="ts">
/**
 * Docker network detail page — `/servers/:id/network/:network`.
 *
 * Mirrors `komodo-main/ui/src/pages/docker/network.tsx`:
 *  - `InspectNetwork` / `ListNetworks` resolve the network
 *  - `Containers` are the endpoints Docker reports on that network
 *  - `IPAM` subnets / gateways / IP ranges
 *  - `DeleteNetwork` (confirmed, offered while nothing is attached)
 */
import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { Info, Trash2, Waypoints } from "@/ui/ak-icons";
import { useExecute, usePermissions, useRead, useSetTitle } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import {
  Breadcrumbs,
  Button,
  ConfirmModal,
  DataTable,
  PageFrame,
  PageGuard,
  SectionCard,
  StatusBadge,
  type DataTableColumn,
  type StatusTone,
} from "@/ui";
import DockerLink from "@/components/docker/DockerLink.vue";
import LabelsSection from "@/components/docker/LabelsSection.vue";
import InspectSection from "@/components/common/InspectSection.vue";
import { useServer } from "@/resources/server/hooks";
import { useDockerText } from "./docker-text";

defineOptions({ name: "NetworkPage" });

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const { tx } = useDockerText();

const serverId = computed(() => String(route.params.id ?? ""));
const networkName = computed(() => String(route.params.network ?? ""));
const isServerRoute = computed(() => String(route.params.type ?? "") === "servers");

const server = useServer(serverId.value);
const serverName = computed(() => server.value?.name ?? serverId.value);

const target = computed(() => ({
  type: "Server" as const,
  id: serverId.value,
}));
const permissions = usePermissions(target.value);
const canInspect = computed(() => permissions.value.specificInspect);
const canExecute = computed(() => permissions.value.canExecute);

const inspect = useRead(
  "InspectNetwork",
  () => ({ server: serverId.value, network: networkName.value }),
  { enabled: () => !!serverId.value && canInspect.value, refetchInterval: 30_000 },
);

const networks = useRead(
  "ListNetworks",
  () => ({ server: serverId.value }),
  { enabled: () => !!serverId.value && !canInspect.value, refetchInterval: 30_000 },
);

const network = computed(() => inspect.data.value);
const listItem = computed(() =>
  networks.data.value?.find((item) => item.name === networkName.value),
);

const isPending = computed(() =>
  canInspect.value ? inspect.isPending.value : networks.isPending.value,
);
const hasError = computed(() =>
  canInspect.value ? !!inspect.error.value : !!networks.error.value,
);
const found = computed(() => !!network.value || !!listItem.value);

useSetTitle(() =>
  [serverName.value, t("docker.network"), networkName.value || tx("unknownName")]
    .filter(Boolean)
    .join(" | "),
);

const containers = computed(() => network.value?.Containers ?? []);
const ipamDriver = computed(
  () => network.value?.IPAM?.Driver ?? listItem.value?.ipam_driver,
);

interface IpamRow {
  Driver?: string;
  Subnet?: string;
  Gateway?: string;
  IPRange?: string;
  [key: string]: unknown;
}

const ipamRows = computed<IpamRow[]>(() => {
  if (network.value) {
    return (network.value.IPAM?.Config ?? []).map((config) => ({
      ...config,
      Driver: ipamDriver.value,
    }));
  }
  const item = listItem.value;
  if (!item?.ipam_subnet && !item?.ipam_gateway) return [];
  return [
    {
      Driver: ipamDriver.value,
      Subnet: item.ipam_subnet,
      Gateway: item.ipam_gateway,
    },
  ];
});

/** Built-in networks are never removable, nor is one with containers on it. */
const BUILTIN = ["none", "host", "bridge"];
const builtin = computed(() => BUILTIN.includes(networkName.value));
const inUse = computed(() =>
  network.value
    ? containers.value.length > 0
    : !!listItem.value?.in_use,
);
const unused = computed(() => !builtin.value && !inUse.value);

const stateLabel = computed(() =>
  builtin.value
    ? tx("builtin")
    : inUse.value
      ? tx("inUse")
      : tx("unused"),
);
const tone = computed<StatusTone>(() =>
  builtin.value ? "idle" : inUse.value ? "running" : "error",
);

const enableIPv6 = computed(
  () => network.value?.EnableIPv6 ?? listItem.value?.enable_ipv6,
);

const details = computed<Record<string, unknown>[]>(() => [
  {
    driver: network.value?.Driver ?? listItem.value?.driver ?? "—",
    scope: network.value?.Scope ?? listItem.value?.scope ?? "—",
    attachable: fmtBool(network.value?.Attachable ?? listItem.value?.attachable),
    internal: fmtBool(network.value?.Internal ?? listItem.value?.internal),
    ipv6: fmtBool(enableIPv6.value),
  },
]);

const detailColumns = computed<DataTableColumn[]>(() => [
  { key: "driver", label: tx("driver") },
  { key: "scope", label: tx("scope") },
  { key: "attachable", label: tx("attachable") },
  { key: "internal", label: tx("internal") },
  { key: "ipv6", label: tx("ipv6") },
]);

const ipamColumns = computed<DataTableColumn[]>(() => [
  { key: "Driver", label: tx("driver") },
  { key: "Subnet", label: tx("subnet") },
  { key: "Gateway", label: tx("gateway") },
  { key: "IPRange", label: tx("ipRange") },
]);

const containerRows = computed<Record<string, unknown>[]>(() =>
  containers.value.map((item) => ({ ...item })),
);

const containerColumns = computed<DataTableColumn[]>(() => [
  { key: "Name", label: t("common.name") },
  { key: "IPv4Address", label: tx("ipv4Address") },
  { key: "IPv6Address", label: tx("ipv6Address") },
  { key: "MacAddress", label: tx("macAddress") },
]);

const options = computed<Array<[string, string]>>(() =>
  Object.entries(network.value?.Options ?? {}),
);
const labels = computed<Array<[string, string]>>(() =>
  Object.entries(network.value?.Labels ?? {}),
);

const deleteOpen = ref(false);
const { mutateAsync: deleteNetwork, isPending: deletePending } =
  useExecute("DeleteNetwork");

const canDelete = computed(
  () => canExecute.value && isServerRoute.value && unused.value && !!found.value,
);

function openDelete() {
  deleteOpen.value = true;
}

async function confirmDelete() {
  await deleteNetwork({
    server: serverId.value,
    name: networkName.value,
  });
  deleteOpen.value = false;
  await router.push(`/servers/${encodeURIComponent(serverId.value)}`);
}

function fmtBool(value: boolean | undefined | null): string {
  if (value === undefined || value === null) return "—";
  return value ? t("common.yes") : t("common.no");
}

const loadError = computed(() =>
  hasError.value
    ? tx("inspectFailed")
    : !found.value && !isPending.value
      ? tx("notFoundNetwork", { name: networkName.value })
      : undefined,
);

const crumbs = computed(() => [
  { label: t("nav.servers"), to: "/servers" },
  {
    label: serverName.value,
    to: `/servers/${encodeURIComponent(serverId.value)}`,
  },
  { label: networkName.value || t("docker.network") },
]);
</script>

<template>
  <PageFrame>
    <template #breadcrumbs>
      <Breadcrumbs :crumbs="crumbs" />
    </template>

    <PageGuard :is-pending="isPending" :error="loadError">
      <header class="network-hero">
        <div class="network-hero__title">
          <h1>{{ networkName }}</h1>
          <StatusBadge :label="stateLabel" :tone="tone" />
        </div>

        <div class="network-hero__meta">
          <span class="network-hero__type">{{ t("docker.network") }}</span>
          <span v-if="network?.Id ?? listItem?.id" class="network-hero__id ak-mono">
            {{ network?.Id ?? listItem?.id }}
          </span>
          <span class="network-hero__scope">
            {{ network?.Driver ?? listItem?.driver ?? "—" }}
          </span>
          <span class="network-hero__scope">
            {{ tx("ipv6") }}: {{ fmtBool(enableIPv6) }}
          </span>
        </div>

        <p v-if="!builtin" class="ak-small ak-muted">
          {{ unused ? tx("unusedHint") : tx("usedHint") }}
        </p>
      </header>

      <section v-if="canExecute" class="network-exec">
        <h2>{{ tx("execute") }}</h2>
        <div class="network-exec__actions">
          <Button
            v-if="canDelete"
            variant="danger"
            :disabled="deletePending"
            @click="openDelete"
          >
            <template #icon-left>
              <Trash2 :size="14" />
            </template>
            {{ tx("deleteNetwork") }}
          </Button>
        </div>
      </section>

      <div class="network-panel">
        <SectionCard :title="tx('details')">
          <template #icon>
            <Info :size="16" />
          </template>
          <DataTable
            :columns="detailColumns"
            :rows="details"
            :row-key="() => 'network'"
            :empty-title="tx('noData')"
          />
        </SectionCard>

        <SectionCard
          v-if="options.length"
          :title="tx('options')"
        >
          <LabelsSection :options="options" searchable />
        </SectionCard>

        <SectionCard v-if="ipamRows.length" :title="tx('ipam')">
          <template #icon>
            <Waypoints :size="16" />
          </template>
          <DataTable
            :columns="ipamColumns"
            :rows="ipamRows"
            :row-key="(_row: Record<string, unknown>, index: number) => index"
            :empty-title="tx('noData')"
          >
            <template #cell-Driver="{ row }">
              {{ row.Driver ?? "—" }}
            </template>
            <template #cell-Subnet="{ row }">
              <span class="ak-mono">{{ row.Subnet ?? "—" }}</span>
            </template>
            <template #cell-Gateway="{ row }">
              <span class="ak-mono">{{ row.Gateway ?? "—" }}</span>
            </template>
            <template #cell-IPRange="{ row }">
              <span class="ak-mono">{{ row.IPRange ?? "—" }}</span>
            </template>
          </DataTable>
        </SectionCard>

        <SectionCard :title="tx('containers')" :loading="false">
          <DataTable
            :columns="containerColumns"
            :rows="containerRows"
            :row-key="(row: Record<string, unknown>) => String(row.ContainerID ?? row.Name)"
            :empty-title="tx('noContainers')"
          >
            <template #cell-Name="{ row }">
              <DockerLink
                v-if="row.Name"
                type="Container"
                :server-id="serverId"
                :name="String(row.Name)"
              />
              <span v-else class="ak-muted">{{ tx("unknownName") }}</span>
            </template>
            <template #cell-IPv4Address="{ row }">
              <span class="ak-mono">{{ row.IPv4Address || "—" }}</span>
            </template>
            <template #cell-IPv6Address="{ row }">
              <span class="ak-mono">{{ row.IPv6Address || "—" }}</span>
            </template>
            <template #cell-MacAddress="{ row }">
              <span class="ak-mono">{{ row.MacAddress || "—" }}</span>
            </template>
          </DataTable>
        </SectionCard>

        <SectionCard v-if="labels.length" :title="tx('labels')">
          <LabelsSection :options="labels" searchable />
        </SectionCard>

        <InspectSection
          :json="network"
          :title="tx('showJson')"
          collapsed
        />
      </div>

      <ConfirmModal
        v-model:open="deleteOpen"
        :title="tx('deleteNetwork')"
        :message="tx('deleteNetworkConfirm', { name: networkName })"
        :confirm-label="tx('deleteNetwork')"
        :loading="deletePending"
        @confirm="confirmDelete"
      />
    </PageGuard>
  </PageFrame>
</template>

<style scoped>
.network-hero {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--border);
}

.network-hero__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.network-hero__title h1 {
  margin: 0;
  font-size: 1.3rem;
  font-weight: 650;
  color: var(--text);
  overflow-wrap: anywhere;
}

.network-hero__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.network-hero__type {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--accent-text);
  background: var(--accent-weak);
  padding: 2px 8px;
  border-radius: 999px;
}

.network-hero__id {
  font-size: 0.76rem;
  color: var(--muted);
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 280px;
  white-space: nowrap;
}

.network-hero__scope {
  font-size: 0.82rem;
  color: var(--text-2);
}

.network-exec {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.network-exec h2 {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 650;
  color: var(--text);
}

.network-exec__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.network-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
</style>
