<script setup lang="ts">
/**
 * Docker volume detail page — `/servers/:id/volume/:volume`.
 *
 * Mirrors `komodo-main/ui/src/pages/docker/volume.tsx`:
 *  - `InspectVolume` / `ListVolumes` resolve the volume
 *  - `ListContainers` finds the containers mounting it
 *  - driver, mountpoint, scope, size, options and labels
 *  - `DeleteVolume` (confirmed, offered while nothing mounts it)
 */
import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { HardDrive, Info, Trash2 } from "@/ui/ak-icons";
import { useExecute, usePermissions, useRead, useSetTitle } from "@/lib/hooks";
import { fmtBytes } from "@/lib/formatting";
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

defineOptions({ name: "VolumePage" });

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const { tx, locale } = useDockerText();

const serverId = computed(() => String(route.params.id ?? ""));
const volumeName = computed(() => String(route.params.volume ?? ""));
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
  "InspectVolume",
  () => ({ server: serverId.value, volume: volumeName.value }),
  { enabled: () => !!serverId.value && canInspect.value, refetchInterval: 30_000 },
);

const volumes = useRead(
  "ListVolumes",
  () => ({ server: serverId.value }),
  { enabled: () => !!serverId.value && !canInspect.value, refetchInterval: 30_000 },
);

const volume = computed(() => inspect.data.value);
const listItem = computed(() =>
  volumes.data.value?.find((item) => item.name === volumeName.value),
);

const isPending = computed(() =>
  canInspect.value ? inspect.isPending.value : volumes.isPending.value,
);
const hasError = computed(() =>
  canInspect.value ? !!inspect.error.value : !!volumes.error.value,
);
const found = computed(() => !!volume.value || !!listItem.value);

useSetTitle(() =>
  [serverName.value, t("docker.volume"), volumeName.value || tx("unknownName")]
    .filter(Boolean)
    .join(" | "),
);

/** Every container of the Server, filtered to the ones mounting this volume. */
const containers = useRead(
  "ListContainers",
  () => ({ server: serverId.value }),
  { enabled: () => !!serverId.value, refetchInterval: 10_000 },
);

const relatedContainers = computed(() =>
  (containers.data.value ?? []).filter((container) =>
    container.volumes?.includes(volumeName.value),
  ),
);

const unused = computed(
  () => !!containers.data.value && relatedContainers.value.length === 0,
);
const inUse = computed(
  () => !!containers.data.value && relatedContainers.value.length > 0,
);

const scope = computed(() => volume.value?.Scope ?? listItem.value?.scope);
const size = computed(
  () => volume.value?.UsageData?.Size ?? listItem.value?.size,
);

const stateLabel = computed(() =>
  unused.value ? tx("unused") : inUse.value ? tx("inUse") : "",
);
const tone = computed<StatusTone>(() =>
  unused.value ? "error" : inUse.value ? "running" : "unknown",
);

const details = computed<Record<string, unknown>[]>(() => [
  {
    driver: volume.value?.Driver ?? listItem.value?.driver ?? "—",
    scope: scope.value ?? "—",
    mountpoint: volume.value?.Mountpoint ?? listItem.value?.mountpoint ?? "—",
    created: fmtDate(volume.value?.CreatedAt ?? listItem.value?.created),
    size:
      size.value !== undefined && Number(size.value) >= 0
        ? fmtBytes(Number(size.value))
        : "—",
  },
]);

const detailColumns = computed<DataTableColumn[]>(() => [
  { key: "driver", label: tx("driver") },
  { key: "scope", label: tx("scope") },
  { key: "mountpoint", label: tx("mountpoint") },
  { key: "created", label: tx("created") },
  { key: "size", label: tx("usedSize") },
]);

const containerRows = computed<Record<string, unknown>[]>(() =>
  relatedContainers.value.map((item) => ({ ...item })),
);

const containerColumns = computed<DataTableColumn[]>(() => [
  { key: "name", label: t("common.name") },
  { key: "state", label: t("docker.state"), width: "140px" },
  { key: "image", label: t("docker.image") },
]);

const options = computed<Array<[string, string]>>(() =>
  Object.entries(volume.value?.Options ?? {}),
);
const labels = computed<Array<[string, string]>>(() =>
  Object.entries(volume.value?.Labels ?? {}),
);

const deleteOpen = ref(false);
const { mutateAsync: deleteVolume, isPending: deletePending } =
  useExecute("DeleteVolume");

const canDelete = computed(
  () => canExecute.value && isServerRoute.value && unused.value && !!found.value,
);

function openDelete() {
  deleteOpen.value = true;
}

async function confirmDelete() {
  await deleteVolume({
    server: serverId.value,
    name: volumeName.value,
  });
  deleteOpen.value = false;
  await router.push(`/servers/${encodeURIComponent(serverId.value)}`);
}

function fmtDate(value: string | number | undefined): string {
  if (value === undefined || value === null || value === "") return "—";
  const numeric = typeof value === "number" ? value : Number(value);
  const date = Number.isFinite(numeric)
    ? new Date(numeric > 1e12 ? numeric : numeric * 1000)
    : new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString(locale.value);
}

const loadError = computed(() =>
  hasError.value
    ? tx("inspectFailed")
    : !found.value && !isPending.value
      ? tx("notFoundVolume", { name: volumeName.value })
      : undefined,
);

const crumbs = computed(() => [
  { label: t("nav.servers"), to: "/servers" },
  {
    label: serverName.value,
    to: `/servers/${encodeURIComponent(serverId.value)}`,
  },
  { label: volumeName.value || t("docker.volume") },
]);
</script>

<template>
  <PageFrame>
    <template #breadcrumbs>
      <Breadcrumbs :crumbs="crumbs" />
    </template>

    <PageGuard :is-pending="isPending" :error="loadError">
      <header class="volume-hero">
        <div class="volume-hero__title">
          <h1>{{ volumeName }}</h1>
          <StatusBadge v-if="stateLabel" :label="stateLabel" :tone="tone" />
        </div>

        <div class="volume-hero__meta">
          <span class="volume-hero__type">{{ t("docker.volume") }}</span>
          <span v-if="scope" class="volume-hero__scope">
            {{ tx("scope") }}: {{ scope }}
          </span>
          <span
            v-if="size !== undefined && Number(size) >= 0"
            class="volume-hero__scope"
          >
            {{ tx("usedSize") }}: {{ fmtBytes(Number(size)) }}
          </span>
        </div>

        <p class="ak-small ak-muted">
          {{ unused ? tx("unusedHint") : inUse ? tx("usedHint") : "" }}
        </p>
      </header>

      <section v-if="canExecute" class="volume-exec">
        <h2>{{ tx("execute") }}</h2>
        <div class="volume-exec__actions">
          <Button
            v-if="canDelete"
            variant="danger"
            :disabled="deletePending"
            @click="openDelete"
          >
            <template #icon-left>
              <Trash2 :size="14" />
            </template>
            {{ tx("deleteVolume") }}
          </Button>
        </div>
      </section>

      <div class="volume-panel">
        <SectionCard :title="tx('details')">
          <template #icon>
            <Info :size="16" />
          </template>
          <DataTable
            :columns="detailColumns"
            :rows="details"
            :row-key="() => 'volume'"
            :empty-title="tx('noData')"
          >
            <template #cell-mountpoint="{ row }">
              <span class="ak-mono">{{ row.mountpoint }}</span>
            </template>
            <template #cell-created="{ row }">
              <span class="ak-mono ak-muted">{{ row.created }}</span>
            </template>
          </DataTable>
        </SectionCard>

        <SectionCard :title="tx('usedBy')">
          <template #icon>
            <HardDrive :size="16" />
          </template>
          <DataTable
            :columns="containerColumns"
            :rows="containerRows"
            :row-key="(row: Record<string, unknown>) => String(row.name)"
            :empty-title="tx('noContainers')"
          >
            <template #cell-name="{ row }">
              <DockerLink
                type="Container"
                :server-id="serverId"
                :name="String(row.name)"
              />
            </template>
            <template #cell-state="{ row }">
              <StatusBadge :label="String(row.state ?? '')" />
            </template>
            <template #cell-image="{ row }">
              <span class="ak-mono ak-muted">{{ row.image }}</span>
            </template>
          </DataTable>
        </SectionCard>

        <SectionCard v-if="options.length" :title="tx('options')">
          <LabelsSection :options="options" searchable />
        </SectionCard>

        <SectionCard v-if="labels.length" :title="tx('labels')">
          <LabelsSection :options="labels" searchable />
        </SectionCard>

        <InspectSection
          :json="volume"
          :title="tx('showJson')"
          collapsed
        />
      </div>

      <ConfirmModal
        v-model:open="deleteOpen"
        :title="tx('deleteVolume')"
        :message="tx('deleteVolumeConfirm', { name: volumeName })"
        :confirm-label="tx('deleteVolume')"
        :loading="deletePending"
        @confirm="confirmDelete"
      />
    </PageGuard>
  </PageFrame>
</template>

<style scoped>
.volume-hero {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--border);
}

.volume-hero__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.volume-hero__title h1 {
  margin: 0;
  font-size: 1.3rem;
  font-weight: 650;
  color: var(--text);
  overflow-wrap: anywhere;
}

.volume-hero__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.volume-hero__type {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--accent-text);
  background: var(--accent-weak);
  padding: 2px 8px;
  border-radius: 999px;
}

.volume-hero__scope {
  font-size: 0.82rem;
  color: var(--text-2);
}

.volume-exec {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.volume-exec h2 {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 650;
  color: var(--text);
}

.volume-exec__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.volume-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
</style>
