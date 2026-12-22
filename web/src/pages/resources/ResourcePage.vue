<script setup lang="ts">
/**
 * Generic resource detail page (`/:type/:id`, eg. `/servers/abc123`).
 *
 * One page for all eleven Komodo resource types. The route's `:type` segment
 * picks the registry bundle, and the page renders:
 *  - a breadcrumb + the type's own `ResourcePageHeader` (when the bundle ships
 *    one) or the shared `EntityHeader` with inline rename;
 *  - the action cluster: template switch, copy (`CopyResourceModal`), delete
 *    (confirm-by-name) and TOML export;
 *  - the meta card: name, description and tags, saved through `Rename<Type>`
 *    and `UpdateResourceMeta`;
 *  - the bundle's `Info` rows and `Executions` bar;
 *  - the body tabs: the bundle's `Config` (which is its own tab set for
 *    Build / Repo / Swarm / Sync) plus Alerts and Updates.
 *
 * A `:type` naming no resource, or an id Core no longer lists, renders
 * `ResourceNotFound`.
 */
import { computed, ref, watch, type Component } from "vue";
import { useRouter } from "vue-router";
import { Download, Pencil, Trash2 } from "@/ui/ak-icons";
import { useI18n } from "@/i18n";
import {
  resourceTypeOfPath,
  SETTINGS_RESOURCES,
  usableResourcePath,
  type UsableResource,
} from "@/lib/targets";
import { resourceComponents } from "@/resources";
import {
  requestErrorMessage,
  useInvalidate,
  useListItemQuery,
  usePermissions,
  usePushRecentlyViewed,
  useRead,
  useSetTitle,
  useWrite,
} from "@/lib/hooks";
import { toast } from "@/lib/toast";
import {
  Breadcrumbs,
  Button,
  ConfirmModal,
  EntityHeader,
  PageFrame,
  SectionCard,
  Tabs,
  type TabItem,
} from "@/ui";
import type { Types } from "@/api/komodo-client";
import ResourceNotFound from "@/resources/shared/ResourceNotFound.vue";
import ResourceIcon from "@/resources/shared/ResourceIcon.vue";
import TagList from "@/components/common/TagList.vue";
import TagsSelector from "@/components/common/TagsSelector.vue";
import TemplateSwitch from "@/components/common/TemplateSwitch.vue";
import ExportToml from "@/components/common/ExportToml.vue";
import AlertList from "@/components/alerts/AlertList.vue";
import UpdatesSection from "@/components/updates/UpdatesSection.vue";
import CopyResourceModal from "./CopyResourceModal.vue";

const props = defineProps<{
  /** The `:type` segment of the route (`servers`, `resource-syncs`, …). */
  type?: string;
  /** The resource id from the route. */
  id?: string;
}>();

const { t } = useI18n();
const router = useRouter();
const invalidate = useInvalidate();

/** The resource type the route names, if it names one at all. */
const resourceType = computed<UsableResource | undefined>(() =>
  resourceTypeOfPath(props.type),
);

/** The type's registered component bundle. */
const components = computed(() =>
  resourceType.value ? resourceComponents(resourceType.value) : undefined,
);

/** The id of the resource (`/servers/<id>`). */
const id = computed(() => props.id ?? "");

/** The list path of the type, for breadcrumbs / back navigation. */
const listPath = computed(() =>
  resourceType.value ? `/${usableResourcePath(resourceType.value)}` : "/",
);

/** The localized human name of the type (`Server`, `Resource Sync`). */
const typeLabel = computed(() =>
  resourceType.value
    ? t(`resources.types.${resourceType.value}`)
    : t("resources.notFound"),
);

/* ------------------------------------------------------------------ *
 * List item + full resource lookups
 * ------------------------------------------------------------------ */

/**
 * The resource's list item. The query is created once (not per re-render):
 * the page is keyed by its route path, so `type` and `id` are stable for the
 * lifetime of the component.
 */
const itemQuery = useListItemQuery(resourceType.value ?? "Server", id.value);

/** The list item of this resource (by id, or by name for a hand-typed url). */
const resource = computed<Types.ResourceListItem<unknown> | undefined>(() =>
  (itemQuery.data.value as Types.ResourceListItem<unknown>[] | undefined)?.find(
    (item) => item.id === id.value || item.name === id.value,
  ),
);
/** True once the lookup answered without the resource: it does not exist. */
const missing = computed(
  () => !!resourceType.value && !resource.value && !itemQuery.isPending.value,
);

/**
 * The full resource lookup of this page's type. Created once (the page is
 * keyed by its route path, so `type` / `id` are stable for the life of the
 * component): calling `useFull` inside a `computed` would register a new
 * query observer on every re-evaluation.
 */
const fullLookup = (() => {
  const useFull = components.value?.useFull;
  if (!useFull || !id.value) return undefined;
  return useFull(id.value) as unknown;
})();

/** The full resource (config + info), when the bundle supplies it. */
const fullResource = computed<Record<string, unknown> | undefined>(() => {
  const raw = fullLookup as
    | Record<string, unknown>
    | { value?: Record<string, unknown> }
    | undefined;
  if (!raw || typeof raw !== "object") return undefined;
  const nested = (raw as { value?: unknown }).value;
  if (nested && typeof nested === "object") {
    return nested as Record<string, unknown>;
  }
  return raw as Record<string, unknown>;
});

const name = computed(() => resource.value?.name ?? id.value);
const description = computed(() => fullResource.value?.description as string | undefined);
const template = computed(() => resource.value?.template === true);
const tags = computed<string[]>(() => resource.value?.tags ?? []);

useSetTitle(() => (resourceType.value ? name.value : t("resources.notFound")));

/** Record the visit in the user's recently-viewed list. */
if (resourceType.value) {
  usePushRecentlyViewed({
    type: resourceType.value as Types.ResourceTarget["type"],
    id: id.value,
  });
}

/* ------------------------------------------------------------------ *
 * Permissions
 * ------------------------------------------------------------------ */

const permissions = usePermissions({
  type: (resourceType.value ?? "Server") as Types.ResourceTarget["type"],
  id: id.value,
});

const canWrite = computed(() => permissions.value.canWrite);
const canExecute = computed(() => permissions.value.canExecute);

/* ------------------------------------------------------------------ *
 * Writes: rename / delete / meta
 * ------------------------------------------------------------------ */

/** A shared error handler: one toast per failed write, no double toast. */
function onWriteError(error: unknown) {
  toast(requestErrorMessage(error), "error");
}

const WRITE_OPTIONS = { showErrorToast: false, onError: onWriteError } as const;

function onRenamed() {
  const type = resourceType.value ?? "Server";
  invalidate(
    [`List${type}s` as never],
    [`Get${type}` as never],
  );
  toast(t("common.saved"), "success");
}

function onDeleted() {
  toast(t("common.deleted"), "success");
  void router.push(listPath.value);
}

const renameSwarm = useWrite("RenameSwarm", { ...WRITE_OPTIONS, onSuccess: onRenamed });
const renameServer = useWrite("RenameServer", { ...WRITE_OPTIONS, onSuccess: onRenamed });
const renameStack = useWrite("RenameStack", { ...WRITE_OPTIONS, onSuccess: onRenamed });
const renameDeployment = useWrite("RenameDeployment", { ...WRITE_OPTIONS, onSuccess: onRenamed });
const renameBuild = useWrite("RenameBuild", { ...WRITE_OPTIONS, onSuccess: onRenamed });
const renameRepo = useWrite("RenameRepo", { ...WRITE_OPTIONS, onSuccess: onRenamed });
const renameProcedure = useWrite("RenameProcedure", { ...WRITE_OPTIONS, onSuccess: onRenamed });
const renameAction = useWrite("RenameAction", { ...WRITE_OPTIONS, onSuccess: onRenamed });
const renameResourceSync = useWrite("RenameResourceSync", { ...WRITE_OPTIONS, onSuccess: onRenamed });
const renameBuilder = useWrite("RenameBuilder", { ...WRITE_OPTIONS, onSuccess: onRenamed });
const renameAlerter = useWrite("RenameAlerter", { ...WRITE_OPTIONS, onSuccess: onRenamed });

const deleteSwarm = useWrite("DeleteSwarm", { ...WRITE_OPTIONS, onSuccess: onDeleted });
const deleteServer = useWrite("DeleteServer", { ...WRITE_OPTIONS, onSuccess: onDeleted });
const deleteStack = useWrite("DeleteStack", { ...WRITE_OPTIONS, onSuccess: onDeleted });
const deleteDeployment = useWrite("DeleteDeployment", { ...WRITE_OPTIONS, onSuccess: onDeleted });
const deleteBuild = useWrite("DeleteBuild", { ...WRITE_OPTIONS, onSuccess: onDeleted });
const deleteRepo = useWrite("DeleteRepo", { ...WRITE_OPTIONS, onSuccess: onDeleted });
const deleteProcedure = useWrite("DeleteProcedure", { ...WRITE_OPTIONS, onSuccess: onDeleted });
const deleteAction = useWrite("DeleteAction", { ...WRITE_OPTIONS, onSuccess: onDeleted });
const deleteResourceSync = useWrite("DeleteResourceSync", { ...WRITE_OPTIONS, onSuccess: onDeleted });
const deleteBuilder = useWrite("DeleteBuilder", { ...WRITE_OPTIONS, onSuccess: onDeleted });
const deleteAlerter = useWrite("DeleteAlerter", { ...WRITE_OPTIONS, onSuccess: onDeleted });

const renaming = computed(
  () =>
    renameSwarm.isPending.value ||
    renameServer.isPending.value ||
    renameStack.isPending.value ||
    renameDeployment.isPending.value ||
    renameBuild.isPending.value ||
    renameRepo.isPending.value ||
    renameProcedure.isPending.value ||
    renameAction.isPending.value ||
    renameResourceSync.isPending.value ||
    renameBuilder.isPending.value ||
    renameAlerter.isPending.value,
);

const deleting = computed(
  () =>
    deleteSwarm.isPending.value ||
    deleteServer.isPending.value ||
    deleteStack.isPending.value ||
    deleteDeployment.isPending.value ||
    deleteBuild.isPending.value ||
    deleteRepo.isPending.value ||
    deleteProcedure.isPending.value ||
    deleteAction.isPending.value ||
    deleteResourceSync.isPending.value ||
    deleteBuilder.isPending.value ||
    deleteAlerter.isPending.value,
);

/** Rename the resource through the concrete `Rename<Type>` RPC. */
function renameTo(next: string) {
  const target = next.trim();
  const type = resourceType.value;
  if (!type || !target || target === name.value || renaming.value) return;
  const payload = { id: id.value, name: target };
  switch (type) {
    case "Swarm":
      renameSwarm.mutate(payload);
      break;
    case "Server":
      renameServer.mutate(payload);
      break;
    case "Stack":
      renameStack.mutate(payload);
      break;
    case "Deployment":
      renameDeployment.mutate(payload);
      break;
    case "Build":
      renameBuild.mutate(payload);
      break;
    case "Repo":
      renameRepo.mutate(payload);
      break;
    case "Procedure":
      renameProcedure.mutate(payload);
      break;
    case "Action":
      renameAction.mutate(payload);
      break;
    case "ResourceSync":
      renameResourceSync.mutate(payload);
      break;
    case "Builder":
      renameBuilder.mutate(payload);
      break;
    case "Alerter":
      renameAlerter.mutate(payload);
      break;
  }
}

/** Delete the resource through the concrete `Delete<Type>` RPC. */
function removeResource() {
  const type = resourceType.value;
  if (!type || deleting.value) return;
  const payload = { id: id.value };
  switch (type) {
    case "Swarm":
      deleteSwarm.mutate(payload);
      break;
    case "Server":
      deleteServer.mutate(payload);
      break;
    case "Stack":
      deleteStack.mutate(payload);
      break;
    case "Deployment":
      deleteDeployment.mutate(payload);
      break;
    case "Build":
      deleteBuild.mutate(payload);
      break;
    case "Repo":
      deleteRepo.mutate(payload);
      break;
    case "Procedure":
      deleteProcedure.mutate(payload);
      break;
    case "Action":
      deleteAction.mutate(payload);
      break;
    case "ResourceSync":
      deleteResourceSync.mutate(payload);
      break;
    case "Builder":
      deleteBuilder.mutate(payload);
      break;
    case "Alerter":
      deleteAlerter.mutate(payload);
      break;
  }
}

/** `UpdateResourceMeta`: the description / tags / template of any resource. */
const updateMeta = useWrite("UpdateResourceMeta", {
  ...WRITE_OPTIONS,
  onSuccess: () => {
    invalidate(
      [`List${resourceType.value ?? "Server"}s` as never],
      ["ListTags"],
    );
    toast(t("common.saved"), "success");
  },
});

/* ---- description / tags drafts ---- */

const descriptionDraft = ref("");
const editingDescription = ref(false);

watch(
  description,
  (value) => {
    if (!editingDescription.value) descriptionDraft.value = value ?? "";
  },
  { immediate: true },
);

function startDescriptionEdit() {
  descriptionDraft.value = description.value ?? "";
  editingDescription.value = true;
}

function saveDescription() {
  const type = resourceType.value;
  if (!type) return;
  updateMeta.mutate({
    target: { type, id: id.value },
    description: descriptionDraft.value,
  } as never);
  editingDescription.value = false;
}

/** Every tag Core knows, for the tag editor. */
const allTags = useRead("ListTags", {}).data as unknown as { value?: Types.Tag[] };

const tagOptions = computed(() =>
  ((allTags?.value ?? []) as Types.Tag[]).map((tag) => ({
    id: tag._id?.$oid ?? "",
    name: tag.name,
    color: tag.color,
  })),
);

const { mutate: createTag } = useWrite("CreateTag", {
  ...WRITE_OPTIONS,
  onSuccess: () => invalidate(["ListTags"]),
});

function setTags(next: string[]) {
  const type = resourceType.value;
  if (!type) return;
  updateMeta.mutate({ target: { type, id: id.value }, tags: next } as never);
}

function onCreateTag(tagName: string) {
  createTag({ name: tagName } as never);
}

/* ------------------------------------------------------------------ *
 * Bundle pieces
 * ------------------------------------------------------------------ */

/**
 * The entries of a bundle `Info` / `Executions` map.
 *
 * Most bundles ship a map of small components, a few ship a single component
 * for the whole section: both shapes are accepted so the page never drops a
 * bundle's blocks.
 */
function entriesOf(value: unknown): Array<[string, Component]> {
  if (!value || typeof value !== "object") return [];
  const record = value as Record<string, unknown>;
  if ("render" in record || "setup" in record || "__name" in record || "__file" in record) {
    return [["main", value as Component]];
  }
  return Object.entries(record).filter(
    ([, entry]) => !!entry && typeof entry === "object",
  ) as Array<[string, Component]>;
}

const infoEntries = computed(() => entriesOf(components.value?.Info));
const executionsFirst = computed(() => !!components.value?.executionsFirst);
const ownsBodyTabs = computed(() => !!components.value?.ownsBodyTabs);

/**
 * The execution entries, each component rendered once: a bundle that maps
 * several keys to the same component would otherwise repeat the whole button
 * group once per key (the Deployment bundle used to list six).
 */
const executionEntries = computed<Array<[string, Component]>>(() => {
  const seen = new Set<unknown>();
  return entriesOf(components.value?.Executions).filter(([, entry]) => {
    if (seen.has(entry)) return false;
    seen.add(entry);
    return true;
  });
});

const pageHeader = computed(() => components.value?.ResourcePageHeader);
const stateComponent = computed(() => components.value?.State);
const descriptionComponent = computed(() => components.value?.Description);
const configComponent = computed(() => components.value?.Config);
const newComponent = computed(() => components.value?.New);

/** The type lives under Settings (Builders / Alerters). */
const underSettings = computed(
  () => !!resourceType.value && SETTINGS_RESOURCES.includes(resourceType.value),
);

/* ------------------------------------------------------------------ *
 * Copy / delete dialogs and body tabs
 * ------------------------------------------------------------------ */

const copyOpen = ref(false);
const deleteOpen = ref(false);
const exportOpen = ref(false);

const view = ref<"Config" | "Alerts" | "Updates">("Config");

const bodyTabs = computed<TabItem[]>(() => [
  { value: "Config", label: t("resources.tabConfig") },
  { value: "Alerts", label: t("resources.tabAlerts") },
  { value: "Updates", label: t("resources.tabUpdates") },
]);

/** The alert list query of this resource. */
const alertQuery = computed<Types.ListAlerts["query"]>(() =>
  resourceType.value
    ? ({
        "target.type": resourceType.value,
        "target.id": id.value,
      } as Types.ListAlerts["query"])
    : undefined,
);

const alertsLink = computed(
  () => `/alerts?type=${resourceType.value ?? ""}&id=${id.value}`,
);

const exportTargets = computed(() =>
  resourceType.value ? [{ type: resourceType.value, id: id.value }] : [],
);

const crumbs = computed(() => [
  ...(underSettings.value
    ? [{ label: t("settings.title"), to: "/settings" }]
    : []),
  {
    label: resourceType.value
      ? t(`nav.${resourceType.value}`)
      : typeLabel.value,
    to: listPath.value,
  },
  { label: name.value },
]);
</script>

<template>
  <ResourceNotFound v-if="!resourceType || !components" :type="undefined" />

  <ResourceNotFound v-else-if="missing" :type="resourceType" />

  <PageFrame v-else>
    <template #breadcrumbs>
      <Breadcrumbs :crumbs="crumbs" />
    </template>

    <div class="rp-header">
      <div class="rp-header-main">
        <!-- The type's own header when it ships one (Server, Repo, Sync). -->
        <component :is="pageHeader" v-if="pageHeader" :id="id" />

        <EntityHeader
          v-else
          :title="name"
          :subtitle="typeLabel"
          renamable
          :renamable-disabled="!canWrite"
          @rename="renameTo"
        >
          <template #icon>
            <ResourceIcon :type="resourceType" :id="id" :size="22" />
          </template>

          <template #badges>
            <component :is="stateComponent" v-if="stateComponent" :id="id" />
            <TagList :tag-ids="tags" :max="3" />
          </template>
        </EntityHeader>
      </div>

      <div class="rp-header-actions">
        <component :is="newComponent" v-if="newComponent && canWrite" />

        <TemplateSwitch
          :type="resourceType"
          :id="id"
          :template="template"
          :name="name"
        />

        <Button size="sm" :disabled="!canWrite" @click="copyOpen = true">
          {{ t("common.copy") }}
        </Button>

        <Button size="sm" variant="ghost" @click="exportOpen = true">
          <Download :size="14" />
          {{ t("exportToml.title") }}
        </Button>

        <Button
          size="sm"
          variant="danger"
          :disabled="!canWrite"
          @click="deleteOpen = true"
        >
          <Trash2 :size="14" />
          {{ t("common.delete") }}
        </Button>
      </div>
    </div>

    <!-- Some types (Stack) put the execution buttons above everything else. -->
    <SectionCard
      v-if="executionsFirst && canExecute && executionEntries.length"
      :title="t('common.actions')"
    >
      <div class="rp-executions">
        <component
          :is="entry"
          v-for="[key, entry] in executionEntries"
          :key="key"
          :id="id"
        />
      </div>
    </SectionCard>

    <!-- Meta: name / description / tags, through Rename<Type> and
         UpdateResourceMeta. -->
    <SectionCard :title="t('resources.tabInfo')">
      <div class="rp-meta">
        <div class="rp-meta-row">
          <span class="rp-meta-label">{{ t("common.name") }}</span>
          <input
            class="ak-input is-sm rp-meta-input"
            type="text"
            :value="name"
            :disabled="!canWrite || renaming"
            :aria-label="t('common.rename')"
            @change="renameTo(($event.target as HTMLInputElement).value)"
            @keydown.enter.prevent="renameTo(($event.target as HTMLInputElement).value)"
          />
          <Pencil :size="13" class="rp-meta-icon" aria-hidden="true" />
        </div>

        <div class="rp-meta-row rp-meta-row--stacked">
          <span class="rp-meta-label">{{ t("common.description") }}</span>
          <p v-if="descriptionComponent" class="rp-meta-desc">
            <component :is="descriptionComponent" />
          </p>
          <template v-if="editingDescription">
            <textarea
              v-model="descriptionDraft"
              class="ak-input"
              rows="3"
              :aria-label="t('common.description')"
            />
            <div class="rp-meta-actions">
              <Button size="sm" variant="ghost" @click="editingDescription = false">
                {{ t("common.cancel") }}
              </Button>
              <Button size="sm" variant="primary" @click="saveDescription">
                {{ t("common.save") }}
              </Button>
            </div>
          </template>
          <template v-else>
            <p class="rp-meta-value">
              {{ description || t("common.empty") }}
            </p>
            <Button
              v-if="canWrite"
              size="sm"
              variant="ghost"
              @click="startDescriptionEdit"
            >
              {{ t("common.edit") }}
            </Button>
          </template>
        </div>

        <div class="rp-meta-row rp-meta-row--stacked">
          <span class="rp-meta-label">{{ t("resources.sectionTags") }}</span>
          <!-- With write access the selector is the only tag control: it
               shows the picked tags and adds / removes them. The read-only
               chip list is for everyone else. -->
          <TagsSelector
            v-if="canWrite"
            :model-value="tags"
            :options="tagOptions"
            @update:model-value="setTags"
            @create="onCreateTag"
          />
          <TagList
            v-else-if="tags.length"
            :tag-ids="tags"
            class="rp-meta-tags"
          />
          <span v-else class="ak-muted rp-meta-tags">
            {{ t("common.empty") }}
          </span>
        </div>
      </div>
    </SectionCard>

    <!-- The bundle's Info rows (state, version, stats, pubkey …). -->
    <SectionCard
      v-if="infoEntries.length"
      :title="t('resources.tabInfo')"
    >
      <div class="rp-info-grid">
        <component
          :is="entry"
          v-for="[key, entry] in infoEntries"
          :key="key"
          :id="id"
        />
      </div>
    </SectionCard>

    <!-- The bundle's execution buttons. -->
    <SectionCard
      v-if="!executionsFirst && canExecute && executionEntries.length"
      :title="t('common.actions')"
    >
      <div class="rp-executions">
        <component
          :is="entry"
          v-for="[key, entry] in executionEntries"
          :key="key"
          :id="id"
        />
      </div>
    </SectionCard>

    <!-- Body: the type's Config / Tabs, plus Alerts and Updates. A bundle
         whose Config is already its own tab set (`ownsBodyTabs`) skips the
         outer bar: its own tabs are the body. -->
    <template v-if="ownsBodyTabs && configComponent">
      <component :is="configComponent" :id="id" />
    </template>

    <Tabs v-else v-model:value="view" :tabs="bodyTabs" :aria-label="typeLabel">
      <template #panel-Config>
        <component :is="configComponent" v-if="configComponent" :id="id" />

        <div v-else class="rp-config-fallback">
          <p class="ak-muted">
            {{ t("resources.empty", { type: typeLabel }) }}
          </p>
          <p class="ak-muted ak-small">{{ t("resources.emptyHint", { type: typeLabel }) }}</p>
        </div>
      </template>

      <template #panel-Alerts>
        <AlertList :query="alertQuery" :show-all-link="alertsLink" large />
      </template>

      <template #panel-Updates>
        <UpdatesSection
          :type="resourceType as Types.ResourceTarget['type']"
          :id="id"
        />
      </template>
    </Tabs>

    <CopyResourceModal
      v-model:open="copyOpen"
      :type="resourceType"
      :id="id"
      :name="name"
    />

    <ConfirmModal
      v-model:open="deleteOpen"
      :title="t('resources.deleteConfirmTitle', { type: typeLabel })"
      :message="t('resources.deleteConfirmBody', { type: typeLabel, name })"
      :confirm-name="name"
      :loading="deleting"
      :confirm-label="t('common.delete')"
      @confirm="removeResource"
    />

    <ExportToml
      v-model:open="exportOpen"
      :targets="exportTargets"
    />
  </PageFrame>
</template>

<style scoped>
.rp-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  min-width: 0;
}

.rp-header-main {
  flex: 1 1 320px;
  min-width: 0;
}

.rp-header-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.rp-meta {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
  min-width: 0;
}

.rp-meta-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

/* Label column + content column: every block gets its own line. */
.rp-meta-row--stacked {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  align-items: start;
  gap: 8px 12px;
}

.rp-meta-row--stacked > :not(.rp-meta-label) {
  grid-column: 2;
}

.rp-meta-row--stacked > .ak-btn {
  justify-self: start;
}

.rp-meta-label {
  flex: 0 0 96px;
  color: var(--muted);
  font-size: 12.5px;
  font-weight: 600;
}

.rp-meta-input {
  flex: 1 1 220px;
  min-width: 160px;
}

.rp-meta-icon {
  color: var(--muted);
}

.rp-meta-value {
  flex: 1 1 240px;
  margin: 0;
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.rp-meta-desc {
  flex: 1 1 240px;
  margin: 0;
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.6;
}

.rp-meta-actions {
  display: flex;
  gap: 6px;
  justify-content: flex-end;
  width: 100%;
}

.rp-meta-tags {
  justify-self: start;
}

.rp-info-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(190px, 100%), 1fr));
  gap: 12px;
  min-width: 0;
}

.rp-info-grid > * {
  min-width: 0;
}

/* Small badges (state, update available) size to their content; components
 * that need the full row (e.g. `.stack-header`) span it explicitly. */
.rp-info-grid > .ak-badge {
  justify-self: start;
  width: max-content;
  max-width: 100%;
}

.rp-executions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.rp-config-fallback {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 4px;
  padding: 20px 0;
}

@media (max-width: 640px) {
  .rp-meta-row--stacked {
    grid-template-columns: minmax(0, 1fr);
  }

  .rp-meta-row--stacked > :not(.rp-meta-label) {
    grid-column: 1;
  }
}
</style>
