<script setup lang="ts">
/**
 * Docker image detail page — `/servers/:id/image/:image`.
 *
 * Mirrors `komodo-main/ui/src/pages/docker/image.tsx`:
 *  - `InspectImage` / `ListImages` resolve the image and its metadata
 *  - `ListImageHistory` lists the layers that built it
 *  - `ListContainers` finds the containers still keeping it alive
 *  - `DeleteImage` removes it (confirmed, and only offered while unused)
 */
import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { History, Info, Trash2 } from "@/ui/ak-icons";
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

defineOptions({ name: "ImagePage" });

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const { tx, locale } = useDockerText();

const serverId = computed(() => String(route.params.id ?? ""));
const imageName = computed(() => String(route.params.image ?? ""));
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

/** Inspect carries size/architecture; the list is the fallback. */
const inspect = useRead(
  "InspectImage",
  () => ({ server: serverId.value, image: imageName.value }),
  { enabled: () => !!serverId.value && canInspect.value, refetchInterval: 30_000 },
);

const images = useRead(
  "ListImages",
  () => ({ server: serverId.value }),
  { enabled: () => !!serverId.value && !canInspect.value, refetchInterval: 30_000 },
);

const image = computed(() => inspect.data.value);
const listItem = computed(() =>
  images.data.value?.find((item) => item.name === imageName.value),
);

const isPending = computed(() =>
  canInspect.value ? inspect.isPending.value : images.isPending.value,
);
const hasError = computed(() =>
  canInspect.value ? !!inspect.error.value : !!images.error.value,
);
const found = computed(() => !!image.value || !!listItem.value);

useSetTitle(() =>
  [serverName.value, t("docker.image"), imageName.value || tx("unknownName")]
    .filter(Boolean)
    .join(" | "),
);

const history = useRead(
  "ListImageHistory",
  () => ({ server: serverId.value, image: imageName.value }),
  { enabled: () => !!serverId.value && canInspect.value },
);

/** Every container of the Server, to attribute the image to its users. */
const containers = useRead(
  "ListContainers",
  () => ({ server: serverId.value }),
  { enabled: () => !!serverId.value, refetchInterval: 10_000 },
);

const imageId = computed(() => image.value?.Id ?? listItem.value?.id);

const relatedContainers = computed(() =>
  (containers.data.value ?? []).filter((container) =>
    imageId.value ? container.image_id === imageId.value : false,
  ),
);

const unused = computed(
  () => !!containers.data.value && relatedContainers.value.length === 0,
);
const inUse = computed(
  () => !!containers.data.value && relatedContainers.value.length > 0,
);

const stateLabel = computed(() =>
  unused.value ? tx("unused") : inUse.value ? tx("inUse") : "",
);
const tone = computed<StatusTone>(() =>
  unused.value ? "error" : inUse.value ? "running" : "unknown",
);

const size = computed(() => image.value?.Size ?? listItem.value?.size);
const architecture = computed(() => image.value?.Architecture);
const os = computed(() => image.value?.Os);

const details = computed(() => {
  const rows: Record<string, unknown>[] = [];
  if (architecture.value) {
    rows.push({ key: tx("architecture"), value: architecture.value });
  }
  if (os.value) {
    rows.push({ key: tx("os"), value: os.value });
  }
  rows.push({
    key: tx("size"),
    value: size.value !== undefined ? fmtBytes(Number(size.value)) : "—",
  });
  if (imageId.value) {
    rows.push({ key: tx("id"), value: imageId.value });
  }
  if (listItem.value?.created || image.value?.Created) {
    rows.push({
      key: tx("created"),
      value: fmtDate(image.value?.Created ?? listItem.value?.created),
    });
  }
  return rows;
});

const detailColumns = computed<DataTableColumn[]>(() => [
  { key: "key", label: t("common.details") },
  { key: "value", label: t("common.name") },
]);

const tags = computed<string[]>(() => {
  const source = image.value?.RepoTags ?? listItem.value?.tags ?? [];
  return source.filter(Boolean);
});

const digests = computed<string[]>(() => {
  const source = image.value?.RepoDigests ?? listItem.value?.digests ?? [];
  return source.filter(Boolean);
});

const labels = computed<Array<[string, string]>>(() =>
  Object.entries(image.value?.Config?.Labels ?? {}),
);

const historyRows = computed<Record<string, unknown>[]>(() =>
  [...(history.data.value ?? [])]
    .reverse()
    .map((item) => ({ ...item })),
);

const historyColumns = computed<DataTableColumn[]>(() => [
  { key: "CreatedBy", label: tx("createdBy"), wrap: true },
  { key: "Size", label: tx("size"), width: "120px" },
  { key: "Created", label: tx("timestamp"), width: "180px" },
]);

const containerRows = computed<
  Record<string, unknown>[]
>(() => relatedContainers.value.map((item) => ({ ...item })));

const containerColumns = computed<DataTableColumn[]>(() => [
  { key: "name", label: t("common.name") },
  { key: "state", label: t("docker.state"), width: "140px" },
  { key: "image", label: t("docker.image") },
]);

const loadError = computed(() =>
  hasError.value
    ? tx("inspectFailed")
    : !found.value && !isPending.value
      ? tx("notFoundImage", { name: imageName.value })
      : undefined,
);

function fmtDate(value: string | number | undefined): string {
  if (value === undefined || value === null) return "—";
  const numeric = typeof value === "number" ? value : Number(value);
  const date = Number.isFinite(numeric)
    ? new Date(numeric > 1e12 ? numeric : numeric * 1000)
    : new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString(locale.value);
}

function fmtHistoryDate(value: number | string | undefined): string {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return "—";
  return fmtDate(numeric * 1000);
}

const deleteOpen = ref(false);
const { mutateAsync: deleteImage, isPending: deletePending } =
  useExecute("DeleteImage");

const canDelete = computed(
  () =>
    canExecute.value &&
    isServerRoute.value &&
    !!image.value?.Id &&
    unused.value,
);

function openDelete() {
  deleteOpen.value = true;
}

async function confirmDelete() {
  await deleteImage({
    server: serverId.value,
    name: imageName.value,
  });
  deleteOpen.value = false;
  await router.push(`/servers/${encodeURIComponent(serverId.value)}`);
}

const crumbs = computed(() => [
  { label: t("nav.servers"), to: "/servers" },
  {
    label: serverName.value,
    to: `/servers/${encodeURIComponent(serverId.value)}`,
  },
  { label: imageName.value || t("docker.image") },
]);
</script>

<template>
  <PageFrame>
    <template #breadcrumbs>
      <Breadcrumbs :crumbs="crumbs" />
    </template>

    <PageGuard :is-pending="isPending" :error="loadError">
      <header class="image-hero">
        <div class="image-hero__title">
          <h1>{{ imageName }}</h1>
          <StatusBadge v-if="stateLabel" :label="stateLabel" :tone="tone" />
        </div>

        <div class="image-hero__meta">
          <span class="image-hero__type">{{ t("docker.image") }}</span>
          <code v-if="imageId" class="image-hero__id ak-mono" :title="imageId">
            {{ imageId }}
          </code>
          <span v-if="size !== undefined" class="image-hero__size">
            {{ fmtBytes(Number(size)) }}
          </span>
        </div>

        <p class="ak-small ak-muted">
          {{ unused ? tx("unusedHint") : inUse ? tx("usedHint") : "" }}
        </p>
      </header>

      <section v-if="canExecute" class="image-exec">
        <h2>{{ tx("execute") }}</h2>
        <div class="image-exec__actions">
          <Button
            v-if="canDelete"
            variant="danger"
            :disabled="deletePending"
            @click="openDelete"
          >
            <template #icon-left>
              <Trash2 :size="14" />
            </template>
            {{ tx("deleteImage") }}
          </Button>
        </div>
      </section>

      <div class="image-panel">
        <SectionCard :title="tx('details')">
          <template #icon>
            <Info :size="16" />
          </template>
          <DataTable
            :columns="detailColumns"
            :rows="details"
            :row-key="(row: Record<string, unknown>) => String(row.key)"
            :empty-title="tx('noData')"
          >
            <template #cell-key="{ row }">
              <span class="ak-muted">{{ row.key }}</span>
            </template>
            <template #cell-value="{ row }">
              <span class="ak-mono">{{ row.value }}</span>
            </template>
          </DataTable>
        </SectionCard>

        <SectionCard v-if="tags.length" :title="tx('tags')">
          <div class="image-chips">
            <span
              v-for="tag in tags"
              :key="tag"
              class="image-chip ak-mono"
              :title="tag"
            >
              {{ tag }}
            </span>
          </div>
        </SectionCard>

        <SectionCard v-if="digests.length" :title="tx('digests')">
          <div class="image-chips">
            <span
              v-for="digest in digests"
              :key="digest"
              class="image-chip ak-mono"
              :title="digest"
            >
              {{ digest }}
            </span>
          </div>
        </SectionCard>

        <SectionCard
          v-if="relatedContainers.length"
          :title="tx('usedBy')"
        >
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

        <SectionCard v-if="historyRows.length" :title="tx('history')">
          <template #icon>
            <History :size="16" />
          </template>
          <DataTable
            :columns="historyColumns"
            :rows="historyRows"
            :row-key="(_row: Record<string, unknown>, index: number) => index"
            :empty-title="tx('noData')"
          >
            <template #cell-CreatedBy="{ row }">
              <span class="ak-mono history-cmd">{{ row.CreatedBy }}</span>
            </template>
            <template #cell-Size="{ row }">
              <span class="ak-mono">{{ fmtBytes(Number(row.Size ?? 0)) }}</span>
            </template>
            <template #cell-Created="{ row }">
              <span class="ak-mono ak-muted">{{ fmtHistoryDate(row.Created as number) }}</span>
            </template>
          </DataTable>
        </SectionCard>

        <SectionCard v-if="labels.length" :title="tx('labels')">
          <LabelsSection :options="labels" searchable />
        </SectionCard>

        <InspectSection
          :json="image"
          :title="tx('showJson')"
          collapsed
        />
      </div>

      <ConfirmModal
        v-model:open="deleteOpen"
        :title="tx('deleteImage')"
        :message="tx('deleteImageConfirm', { name: imageName })"
        :confirm-label="tx('deleteImage')"
        :loading="deletePending"
        @confirm="confirmDelete"
      />
    </PageGuard>
  </PageFrame>
</template>

<style scoped>
.image-hero {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--border);
}

.image-hero__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.image-hero__title h1 {
  margin: 0;
  font-size: 1.3rem;
  font-weight: 650;
  color: var(--text);
  overflow-wrap: anywhere;
}

.image-hero__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.image-hero__type {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--accent-text);
  background: var(--accent-weak);
  padding: 2px 8px;
  border-radius: 999px;
}

.image-hero__id {
  font-size: 0.78rem;
  color: var(--muted);
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 320px;
  white-space: nowrap;
}

.image-hero__size {
  font-size: 0.82rem;
  color: var(--text-2);
}

.image-exec {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.image-exec h2 {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 650;
  color: var(--text);
}

.image-exec__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.image-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.image-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.image-chip {
  display: inline-flex;
  max-width: 100%;
  padding: 2px 8px;
  font-size: 12px;
  border-radius: 6px;
  background: var(--panel-3);
  border: 1px solid var(--border);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.history-cmd {
  display: block;
  max-width: 420px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
}
</style>
