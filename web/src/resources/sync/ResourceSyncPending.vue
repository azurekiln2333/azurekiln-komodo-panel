<script setup lang="ts">
/**
 * Resource Sync pending view (the Execute / Commit tab).
 *
 * Ported from `resources/sync/pending.tsx`: pending errors, pending
 * deploys, pending resource / variable / user group updates as TOML
 * blocks or side-by-side diffs (`DiffEditor`, oriented by view), and
 * the per-resource "Execute Change" / typed-name "Execute Delete"
 * buttons.
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { useExecute, useInvalidate, usePermissions, useWrite } from "@/lib/hooks";
import { ConfirmModal, Button, Pill } from "@/ui";
import { CodeEditor, DiffEditor, StatusBadge } from "@/ui";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import { useFullResourceSync, useResourceSyncActionState } from "./index";
import { syncExecuteView } from "@/lib/sync";
import { Types } from "@/api/komodo-client";

const props = defineProps<{
  id: string;
  view: "Execute" | "Commit";
  /** The sync info (so the component also works inside `Tabs`). */
  titleOther?: boolean;
}>();

const { t } = useI18n();
const sync = useFullResourceSync(props.id);
const actionState = useResourceSyncActionState(props.id);
const permissions = usePermissions({ type: "ResourceSync", id: props.id });
const canExecute = computed(() => permissions.value.canExecute);
const invalidate = useInvalidate();
const { mutateAsync: runSync, isPending } = useExecute("RunSync");
const { mutateAsync: commitSync, isPending: commitPending } = useWrite("CommitSync");
const { mutateAsync: refreshPending, isPending: refreshPendingLoading } = useWrite(
  "RefreshResourceSyncPending",
);

const loading = computed(() => isPending.value || !!actionState.value?.syncing);

// A sync whose pending error says the delete pass is refused shows why
// instead of the Execute button.
const executeView = computed(() =>
  sync.value ? syncExecuteView(sync.value, false) : "none",
);

const pendingError = computed(() => sync.value?.info?.pending_error);
const pendingDeployError = computed(() => sync.value?.info?.pending_deploy_error);
const pendingDeploys = computed(() => sync.value?.info?.pending_deploys ?? []);
const resourceUpdates = computed(() => sync.value?.info?.resource_updates ?? []);
const variableUpdates = computed(() => sync.value?.info?.variable_updates ?? []);
const userGroupUpdates = computed(() => sync.value?.info?.user_group_updates ?? []);

const hasAnything = computed(
  () =>
    !!pendingError.value ||
    !!pendingDeployError.value ||
    pendingDeploys.value.length > 0 ||
    resourceUpdates.value.length > 0 ||
    variableUpdates.value.length > 0 ||
    userGroupUpdates.value.length > 0,
);

/** `Delete` becomes `Add` in the Commit direction (the UI holds the value,
 *  the file does not), and `Create` becomes `Remove`. */
function reversePendingType(type: Types.DiffData["type"]): string {
  switch (type) {
    case "Create":
      return "Remove";
    case "Update":
      return "Update";
    case "Delete":
      return "Add";
  }
}

function typeLabel(type: Types.DiffData["type"]): string {
  return props.view === "Commit" ? reversePendingType(type) : type;
}

function diffIntention(type: Types.DiffData["type"]): string {
  if (type === "Update") return "Info";
  if (type === "Create") return props.view === "Commit" ? "Critical" : "Good";
  return props.view === "Commit" ? "Good" : "Critical";
}

// ---- per-change execution ----

const confirmDelete = ref<{ type: string; id: string; name: string } | undefined>();

async function executeChange(update: Types.ResourceDiff) {
  if (!sync.value) return;
  const type = update.target.type;
  const resourceName =
    update.data.type === "Create"
      ? (update.data.data.name ?? update.target.id)
      : update.target.id;
  await runSync({
    sync: props.id,
    resource_type: type,
    resources: [resourceName],
  } as never);
}

async function executeDelete() {
  if (!confirmDelete.value || !sync.value) return;
  const target = confirmDelete.value;
  confirmDelete.value = undefined;
  await runSync({
    sync: props.id,
    resource_type: target.type,
    resources: [target.id],
  } as never);
}

async function runAll() {
  await runSync({ sync: props.id } as never);
}

async function commitAll() {
  await commitSync({ sync: props.id } as never);
}

async function refresh() {
  await refreshPending({ sync: props.id } as never);
  invalidate(["GetResourceSync"], ["ListResourceSyncs"]);
}

/** The display name for a `Create` target (only the TOML name exists). */
function createName(update: Types.ResourceDiff): string {
  if (update.data.type !== "Create") return update.target.id;
  return update.data.data.name ?? update.target.id;
}

const deployCount = computed(() => pendingDeploys.value.length);
</script>

<template>
  <section class="sync-pending ak-config-layout">
    <header class="sync-pending__head ak-row-between">
      <div class="sync-pending__mode">
        <span class="ak-muted">{{ t("{view} Mode", { view }) }}:</span>
        <span v-if="view === 'Execute'">
          {{ t("Update resources in the UI to match the file changes.") }}
        </span>
        <span v-else>
          {{ t("Update resources in the file to match the UI changes.") }}
        </span>
      </div>
      <div class="sync-pending__actions ak-row">
        <Button variant="default" size="sm" :loading="refreshPendingLoading" @click="refresh">
          {{ t("Refresh Pending") }}
        </Button>
        <Button
          v-if="view === 'Execute' && executeView === 'execute'"
          :loading="loading"
          @click="runAll"
        >
          {{ t("Execute Sync") }}
        </Button>
        <Button
          v-if="view === 'Commit' && canExecute"
          :loading="commitPending"
          @click="commitAll"
        >
          {{ t("Commit Changes") }}
        </Button>
      </div>
    </header>

    <!-- Execute view: a delete-pass refusal is shown in place of the button -->
    <p v-if="view === 'Execute' && executeView === 'refused'" class="sync-pending__refused ak-row">
      <StatusBadge :label="t('Refused')" tone="error" />
      {{
        pendingError ||
        t(
          "The sync files declare nothing, so Core refuses to delete. Set 'Allow Deleting Everything' to delete everything this sync includes.",
        )
      }}
    </p>

    <!-- PENDING ERROR -->
    <div v-if="pendingError" class="sync-pending__error ak-stack-sm">
      <h3>{{ t("Error") }}</h3>
      <pre class="sync-pending__log">{{ pendingError }}</pre>
    </div>

    <!-- PENDING DEPLOY ERROR (Execute direction only) -->
    <div v-if="view === 'Execute' && pendingDeployError" class="sync-pending__error ak-stack-sm">
      <h3>{{ t("Deploy Error") }}</h3>
      <pre class="sync-pending__log">{{ pendingDeployError }}</pre>
    </div>

    <!-- PENDING DEPLOYS (Execute direction only) -->
    <div v-if="view === 'Execute' && deployCount" class="sync-pending__deploys ak-stack-sm">
      <h3 class="ak-text-warning">
        {{ t("{count} Resources to Deploy", { count: deployCount }) }}
      </h3>
      <div v-for="deploy in pendingDeploys" :key="deploy.target.type + deploy.target.id" class="sync-pending__deploy">
        <ResourceLink :type="deploy.target.type as never" :id="deploy.target.id" />
        <pre class="sync-pending__log">
<span class="ak-muted">{{ t("Reason") }}:</span> {{ deploy.reason }}
        </pre>
        <div v-if="deploy.after.length" class="sync-pending__after">
          <span class="ak-muted">{{ t("After") }}:</span>
          <ResourceLink
            v-for="after in deploy.after"
            :key="after.type + after.id"
            :type="after.type as never"
            :id="after.id"
          />
        </div>
      </div>
    </div>

    <!-- PENDING RESOURCE UPDATES -->
    <div
      v-for="update in resourceUpdates"
      :key="update.target.type + update.target.id"
      class="sync-pending__card ak-card"
    >
      <header class="sync-pending__card-head ak-row-between">
        <div class="sync-pending__card-titles ak-row">
          <span class="sync-pending__type" :class="`is-${diffIntention(update.data.type).toLowerCase()}`">
            {{ typeLabel(update.data.type) }}
          </span>
          <Pill small>{{ update.target.type }}</Pill>
          <span v-if="update.data.type === 'Create'" class="sync-pending__name">
            {{ createName(update) }}
          </span>
          <ResourceLink
            v-else
            :type="update.target.type as never"
            :id="update.target.id"
          />
        </div>
        <div class="sync-pending__card-actions ak-row">
          <template v-if="canExecute && view === 'Execute'">
            <Button
              v-if="update.data.type === 'Delete'"
              variant="danger"
              size="sm"
              :disabled="loading"
              @click="
                confirmDelete = {
                  type: update.target.type,
                  id: update.target.id,
                  name: update.target.id,
                }
              "
            >
              {{ t("Execute Delete") }}
            </Button>
            <Button v-else size="sm" :loading="loading" @click="executeChange(update)">
              {{ t("Execute Change") }}
            </Button>
          </template>
        </div>
      </header>

      <CodeEditor
        v-if="update.data.type === 'Create'"
        :model-value="update.data.data.proposed"
        language="toml"
        read-only
        :height="360"
      />
      <DiffEditor
        v-else-if="update.data.type === 'Update'"
        :original="view === 'Execute' ? update.data.data.current : update.data.data.proposed"
        :modified="view === 'Execute' ? update.data.data.proposed : update.data.data.current"
        language="toml"
        :height="420"
      />
      <CodeEditor
        v-else
        :model-value="update.data.data.current"
        language="toml"
        read-only
        :height="360"
      />
    </div>

    <!-- PENDING VARIABLE UPDATES -->
    <div
      v-for="(data, index) in variableUpdates"
      :key="`var-${index}`"
      class="sync-pending__card ak-card"
    >
      <header class="sync-pending__card-head ak-row-between">
        <div class="sync-pending__card-titles ak-row">
          <span class="sync-pending__type" :class="`is-${diffIntention(data.type).toLowerCase()}`">
            {{ typeLabel(data.type) }}
          </span>
          <Pill small>{{ t("Variable") }}</Pill>
        </div>
      </header>
      <CodeEditor
        v-if="data.type === 'Create'"
        :model-value="data.data.proposed"
        language="toml"
        read-only
        :height="360"
      />
      <DiffEditor
        v-else-if="data.type === 'Update'"
        :original="view === 'Execute' ? data.data.current : data.data.proposed"
        :modified="view === 'Execute' ? data.data.proposed : data.data.current"
        language="toml"
        :height="420"
      />
      <CodeEditor
        v-else
        :model-value="data.data.current"
        language="toml"
        read-only
        :height="360"
      />
    </div>

    <!-- PENDING USER GROUP UPDATES -->
    <div
      v-for="(data, index) in userGroupUpdates"
      :key="`group-${index}`"
      class="sync-pending__card ak-card"
    >
      <header class="sync-pending__card-head ak-row-between">
        <div class="sync-pending__card-titles ak-row">
          <span class="sync-pending__type" :class="`is-${diffIntention(data.type).toLowerCase()}`">
            {{ typeLabel(data.type) }}
          </span>
          <Pill small>{{ t("User Group") }}</Pill>
        </div>
      </header>
      <CodeEditor
        v-if="data.type === 'Create'"
        :model-value="data.data.proposed"
        language="toml"
        read-only
        :height="360"
      />
      <DiffEditor
        v-else-if="data.type === 'Update'"
        :original="view === 'Execute' ? data.data.current : data.data.proposed"
        :modified="view === 'Execute' ? data.data.proposed : data.data.current"
        language="toml"
        :height="420"
      />
      <CodeEditor
        v-else
        :model-value="data.data.current"
        language="toml"
        read-only
        :height="360"
      />
    </div>

    <p v-if="!hasAnything" class="sync-pending__empty ak-muted">
      {{ t("No pending changes.") }}
    </p>

    <!-- Execute Delete: typing the resource name confirms it, as deleting
         the resource from its own page does. -->
    <ConfirmModal
      :open="!!confirmDelete"
      :title="t('Confirm Delete {type}', { type: confirmDelete?.type ?? '' })"
      :confirm-label="t('Execute Delete')"
      :confirm-name="confirmDelete?.name"
      :loading="loading"
      danger
      @update:open="(value: boolean) => !value && (confirmDelete = undefined)"
      @confirm="executeDelete"
    >
      {{ t("Executing a pending delete takes the resource down.") }}
    </ConfirmModal>
  </section>
</template>

<style scoped>
.sync-pending {
  min-width: 0;
}

.sync-pending__head {
  align-items: flex-start;
  gap: 10px 16px;
  min-width: 0;
  padding: 14px 16px;
  border-bottom: 1px solid var(--ak-border);
}

.sync-pending__mode {
  flex: 1 1 260px;
  min-width: 0;
  color: var(--ak-ink-2);
  font-size: 13px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}

.sync-pending__actions {
  gap: 8px;
}

.sync-pending__refused {
  padding: 10px 14px;
  border: 1px solid var(--ak-danger-line);
  border-radius: var(--ak-radius-sm);
  background: var(--ak-danger-soft);
  color: var(--ak-danger);
  font-size: 13px;
  line-height: 1.55;
}

.sync-pending__error,
.sync-pending__deploys {
  gap: 8px;
  min-width: 0;
}

.sync-pending__error h3,
.sync-pending__deploys h3 {
  font-size: 13px;
  font-weight: 650;
}

.sync-pending__deploy {
  display: grid;
  gap: 6px;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--ak-border);
  border-radius: var(--ak-radius-sm);
  background: var(--ak-surface-2);
}

.sync-pending__after {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.sync-pending__log {
  margin: 0;
  padding: 8px 10px;
  overflow: auto;
  border-radius: var(--ak-radius-sm);
  background: var(--ak-surface-2);
  font-family: var(--ak-font-mono);
  font-size: var(--ak-fs-small);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.sync-pending__card {
  display: grid;
  gap: 10px;
  min-width: 0;
  padding: 14px 16px;
}

.sync-pending__card-head {
  align-items: center;
  gap: 8px 12px;
  min-width: 0;
}

.sync-pending__card-actions {
  gap: 8px;
  flex-wrap: wrap;
}

.sync-pending__card-titles {
  gap: 8px;
  min-width: 0;
}

.sync-pending__type {
  font-size: var(--ak-fs-small);
  font-weight: 650;
}

.sync-pending__type.is-good {
  color: var(--ak-success);
}

.sync-pending__type.is-critical {
  color: var(--ak-danger);
}

.sync-pending__type.is-info {
  color: var(--ak-primary-text);
}

.sync-pending__name {
  color: var(--ak-ink);
  font-weight: 600;
  overflow-wrap: anywhere;
}

.sync-pending__empty {
  padding: 14px 16px;
}
</style>
