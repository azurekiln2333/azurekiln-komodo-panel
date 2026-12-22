<script setup lang="ts">
/**
 * Resource Sync Config tab.
 *
 * Ported from `resources/sync/config.tsx`: the mode selector (UI Defined /
 * Files On Server / Git Repo), each mode's source fields, the general
 * delete / managed / allow_empty_delete switches, tag matching, the
 * include toggles, the pending-alert switch, and the git webhook block.
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { usePermissions, useRead, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import {
  CodeEditor,
  ConfigItem,
  ConfigLayout,
  ConfigSection,
  InputList,
  Switch,
} from "@/ui";
import TagsFilter from "@/components/common/TagsFilter.vue";
import WebhookSection from "@/components/common/WebhookSection.vue";
import LinkedRepo from "@/components/config/LinkedRepo.vue";
import { useFullResourceSync } from "./index";
import { Types } from "@/api/komodo-client";

type SyncMode = "UI Defined" | "Files On Server" | "Git Repo" | undefined;
const SYNC_MODES: SyncMode[] = ["UI Defined", "Files On Server", "Git Repo"];

const props = defineProps<{ id: string }>();
const { t } = useI18n();

const sync = useFullResourceSync(props.id);
const permissions = usePermissions({ type: "ResourceSync", id: props.id });
const canWrite = computed(() => permissions.value.canWrite);

const config = computed(() => sync.value?.config);
/** `canWrite` includes `ui_write_disabled` (also for admins). */
const disabled = computed(() => !canWrite.value);

/** The pending config diff (only added / changed keys are written). */
const update = ref<Partial<Types.ResourceSyncConfig>>({});
const saving = ref(false);

const { mutateAsync: updateSync } = useWrite("UpdateResourceSync");

const original = computed<Types.ResourceSyncConfig | undefined>(() => config.value);

function pick<K extends keyof Types.ResourceSyncConfig>(key: K): Types.ResourceSyncConfig[K] | undefined {
  if (key in update.value) return update.value[key] as Types.ResourceSyncConfig[K];
  return config.value?.[key];
}

function set(patch: Partial<Types.ResourceSyncConfig>) {
  if (disabled.value) return;
  update.value = { ...update.value, ...patch };
}

function setMode(mode: SyncMode) {
  if (mode === "Files On Server") {
    set({ files_on_host: true });
  } else if (mode === "Git Repo") {
    set({
      files_on_host: false,
      repo: pick("repo") || "namespace/repo",
    });
  } else if (mode === "UI Defined") {
    set({
      files_on_host: false,
      repo: "",
      file_contents:
        pick("file_contents") || "# Initialize the sync to import your current resources.\n",
    });
  } else {
    set({ files_on_host: false, repo: "", file_contents: "" });
  }
}

const mode = computed<SyncMode>(() => {
  if (pick("files_on_host")) return "Files On Server";
  if (pick("repo") || pick("linked_repo")) return "Git Repo";
  if (pick("file_contents")) return "UI Defined";
  return undefined;
});

const repoLinked = computed(() => !!(pick("linked_repo") ?? config.value?.linked_repo));
const managed = computed(() => pick("managed") ?? false);
const deletes = computed(() => managed.value || (pick("delete") ?? false));
const includeResources = computed(() => pick("include_resources") ?? true);

const gitProvider = computed(() => pick("git_provider") ?? "github.com");
const coreInfo = useRead("GetCoreInfo", {});
const webhookBase = computed(() => coreInfo.data.value?.webhook_base_url ?? "");

/** Per-field diff, for the save confirm dialog and the dirty flag. */
const changes = computed(() => {
  const result: Record<string, { field: string; original: unknown; updated: unknown }> = {};
  for (const [field, value] of Object.entries(update.value)) {
    const before = (original.value as unknown as Record<string, unknown> | undefined)?.[field];
    if (JSON.stringify(before) !== JSON.stringify(value)) {
      result[field] = { field, original: before, updated: value };
    }
  }
  return result;
});

const dirty = computed(() => Object.keys(changes.value).length > 0);

async function save() {
  if (!dirty.value) return;
  saving.value = true;
  try {
    await updateSync({ id: props.id, config: update.value });
    update.value = {};
    toast(t("Resource sync updated."), "success");
  } finally {
    saving.value = false;
  }
}

function reset() {
  update.value = {};
}

/** `match_tags` are tag ids / names; the pill editor round-trips them. */
const matchTags = computed(() => pick("match_tags") ?? []);

function setMatchTags(tags: string[]) {
  set({ match_tags: tags });
}

const resourcePaths = computed(() => pick("resource_path") ?? []);

const fileContents = computed(
  () => pick("file_contents") || "# Initialize the sync to import your current resources.\n",
);
</script>

<template>
  <ConfigLayout
    v-if="config"
    :dirty="dirty"
    :saving="saving"
    :can-save="!disabled"
    @save="save"
    @reset="reset"
  >
    <!-- ============ CHOOSE MODE ============ -->
    <ConfigSection :title="t('Choose Mode')">
      <ConfigItem
        :label="t('Choose Mode')"
        :description="
          t('Will the file contents be defined in UI, stored on the server, or pulled from a git repo?')
        "
      >
        <select
          class="ak-select"
          :value="mode ?? ''"
          :disabled="disabled"
          :aria-label="t('Choose Mode')"
          @change="setMode((($event.target as HTMLSelectElement).value || undefined) as SyncMode)"
        >
          <option value="" disabled>{{ t("Choose Mode") }}</option>
          <option v-for="option in SYNC_MODES" :key="option ?? 'none'" :value="option">
            {{ t(option as string) }}
          </option>
        </select>
      </ConfigItem>
    </ConfigSection>

    <!-- ============ GIT REPO ============ -->
    <template v-if="mode === 'Git Repo'">
      <ConfigSection :title="t('Source')">
        <ConfigItem :label="repoLinked ? t('Repo: {repo}', { repo: pick('linked_repo') ?? '' }) : t('Select Repo')">
          <LinkedRepo
            :linked-repo="pick('linked_repo')"
            :repo-linked="repoLinked"
            :disabled="disabled"
            @update="
              (patch: any) =>
                set({
                  linked_repo: patch.linked_repo,
                  git_provider: 'github.com',
                  git_account: '',
                  git_https: true,
                  repo: patch.linked_repo ? '' : 'namespace/repo',
                  branch: 'main',
                  commit: '',
                })
            "
          />
        </ConfigItem>

        <template v-if="!repoLinked">
          <ConfigItem :label="t('Git Provider')" :description="t('The git provider domain. Default: github.com')">
            <input
              class="ak-input"
              type="text"
              :value="pick('git_provider')"
              :disabled="disabled"
              @input="set({ git_provider: ($event.target as HTMLInputElement).value })"
            />
          </ConfigItem>
          <ConfigItem :label="t('Git Account')" :description="t('The git account used to access private repos.')">
            <input
              class="ak-input"
              type="text"
              :value="pick('git_account') ?? ''"
              :placeholder="t('None')"
              :disabled="disabled"
              @input="set({ git_account: ($event.target as HTMLInputElement).value })"
            />
          </ConfigItem>
          <ConfigItem :label="t('Repo')" :description="t('The repo path on the provider. {namespace}/{repo_name}')">
            <input
              class="ak-input"
              type="text"
              :value="pick('repo') ?? ''"
              :placeholder="t('Enter repo')"
              :disabled="disabled"
              @input="set({ repo: ($event.target as HTMLInputElement).value })"
            />
          </ConfigItem>
          <ConfigItem :label="t('Branch')" :description="t(`Select a custom branch, or default to 'main'.`)">
            <input
              class="ak-input"
              type="text"
              :value="pick('branch') ?? ''"
              :placeholder="t('Enter branch')"
              :disabled="disabled"
              @input="set({ branch: ($event.target as HTMLInputElement).value })"
            />
          </ConfigItem>
          <ConfigItem
            :label="t('Commit Hash')"
            :description="t('Optional. Switch to a specific commit hash after cloning the branch.')"
          >
            <input
              class="ak-input"
              type="text"
              :value="pick('commit') ?? ''"
              :placeholder="t('Input commit hash')"
              :disabled="disabled"
              @input="set({ commit: ($event.target as HTMLInputElement).value })"
            />
          </ConfigItem>
          <ConfigItem :label="t('Use HTTPS')" :description="t('Whether to use https to clone the repo (versus http).')">
            <Switch
              :model-value="pick('git_https') ?? true"
              :disabled="disabled"
              :label="t('Use HTTPS')"
              @update:model-value="(value: boolean) => set({ git_https: value })"
            />
          </ConfigItem>
        </template>
      </ConfigSection>
    </template>

    <!-- ============ GENERAL + PATHS ============ -->
    <ConfigSection :title="t('General')">
      <ConfigItem
        v-if="mode === 'Files On Server' || mode === 'Git Repo'"
        :label="t('Resource Paths')"
        :description="
          mode === 'Files On Server'
            ? t(`Add '.toml' files or folders to the sync. Relative to '/syncs/{sync_name}'.`)
            : t(`Add '.toml' files or folders to the sync, relative to the root of the repo.`)
        "
      >
        <InputList
          :model-value="resourcePaths"
          :add-label="t('Add Path')"
          :placeholder="t('Input resource path')"
          :disabled="disabled"
          @update:model-value="(paths: string[]) => set({ resource_path: paths })"
        />
      </ConfigItem>

      <ConfigItem
        :label="t('Managed')"
        :description="
          t(
            `Enabled managed mode / the 'Commit' button. Commit is the 'reverse' of Execute, and will update the sync file with your configs updated in the UI. Also deletes unmatched resources on Execute.`,
          )
        "
      >
        <Switch
          :model-value="managed"
          :disabled="disabled"
          :label="t('Managed')"
          @update:model-value="(value: boolean) => set({ managed: value })"
        />
      </ConfigItem>

      <ConfigItem
        :label="t('Delete Unmatched Resources')"
        :description="
          t(
            'Executions will delete any resources (and the variables / user groups, when included) not found in the resource files. Only use this when using one sync for everything.',
          )
        "
      >
        <Switch
          :model-value="managed || (pick('delete') ?? false)"
          :disabled="disabled || managed"
          :label="t('Delete Unmatched Resources')"
          @update:model-value="(value: boolean) => set({ delete: value })"
        />
      </ConfigItem>

      <ConfigItem
        v-if="deletes"
        :label="t('Allow Deleting Everything')"
        :description="
          t(
            'When the files declare nothing this sync manages (an empty file, a file moved away from the resource path, an empty directory), executions refuse to delete, and the pending view says why. Enable to delete every included resource then.',
          )
        "
      >
        <Switch
          :model-value="pick('allow_empty_delete') ?? false"
          :disabled="disabled"
          :label="t('Allow Deleting Everything')"
          @update:model-value="(value: boolean) => set({ allow_empty_delete: value })"
        />
      </ConfigItem>
    </ConfigSection>

    <!-- ============ MATCH TAGS ============ -->
    <ConfigSection
      :title="t('Match Tags')"
      :description="t('Only sync resources matching all of these tags.')"
    >
      <ConfigItem :label="t('Match Tags')">
        <div class="config-tags" :class="{ 'is-subtle-muted': disabled || !includeResources }">
          <TagsFilter
            :model-value="matchTags"
            @update:model-value="setMatchTags"
          />
        </div>
        <p v-if="!includeResources" class="ak-muted">
          {{ t("Enable 'Sync Resources' to match tags.") }}
        </p>
      </ConfigItem>
    </ConfigSection>

    <!-- ============ INCLUDE ============ -->
    <ConfigSection :title="t('Include')">
      <ConfigItem :label="t('Sync Resources')" :description="t('Include resources (servers, stacks, etc.) in the sync.')">
        <Switch
          :model-value="includeResources"
          :disabled="disabled"
          :label="t('Sync Resources')"
          @update:model-value="(value: boolean) => set({ include_resources: value })"
        />
      </ConfigItem>
      <ConfigItem :label="t('Sync Variables')" :description="t('Include variables in the sync.')">
        <Switch
          :model-value="pick('include_variables') ?? false"
          :disabled="disabled"
          :label="t('Sync Variables')"
          @update:model-value="(value: boolean) => set({ include_variables: value })"
        />
      </ConfigItem>
      <ConfigItem :label="t('Sync User Groups')" :description="t('Include user groups in the sync.')">
        <Switch
          :model-value="pick('include_user_groups') ?? false"
          :disabled="disabled"
          :label="t('Sync User Groups')"
          @update:model-value="(value: boolean) => set({ include_user_groups: value })"
        />
      </ConfigItem>
    </ConfigSection>

    <!-- ============ ALERTS ============ -->
    <ConfigSection :title="t('Alerts')">
      <ConfigItem
        :label="t('Pending Alerts')"
        :description="t('Send a message to your Alerters when the Sync has Pending Changes')"
      >
        <Switch
          :model-value="pick('pending_alert') ?? true"
          :disabled="disabled"
          :label="t('Pending Alerts')"
          @update:model-value="(value: boolean) => set({ pending_alert: value })"
        />
      </ConfigItem>
    </ConfigSection>

    <!-- ============ UI DEFINED FILE CONTENTS ============ -->
    <ConfigSection
      v-if="mode === 'UI Defined'"
      :title="t('Resource File')"
      :description="t('Manage the resource file contents here, or use a git repo / the files on host option.')"
    >
      <CodeEditor
        :model-value="fileContents"
        language="toml"
        :read-only="disabled"
        :height="520"
        @update:model-value="(value: string) => set({ file_contents: value })"
      />
    </ConfigSection>

    <!-- ============ WEBHOOKS (git repo only) ============ -->
    <ConfigSection
      v-if="mode === 'Git Repo'"
      :title="t('Webhooks')"
      :description="
        t(
          'Copy the webhook given here, and configure your {provider}-style repo provider to send webhooks to Komodo',
          { provider: gitProvider },
        )
      "
    >
      <p class="ak-muted ak-small">{{ webhookBase }}</p>
      <WebhookSection
        resource="action"
        :id="props.id"
        :name="sync?.name"
        id-or-name="Name"
        integration="Github"
        :branch="pick('branch') ?? 'main'"
        :webhook-enabled="pick('webhook_enabled') ?? false"
        :webhook-secret="pick('webhook_secret') ?? ''"
        :disabled="disabled"
        @update:branch="(value: string) => set({ branch: value })"
        @update:webhook-enabled="(value: boolean) => set({ webhook_enabled: value })"
        @update:webhook-secret="(value: string) => set({ webhook_secret: value })"
      />
    </ConfigSection>
  </ConfigLayout>
</template>

<style scoped>
.config-tags {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.config-tags.is-subtle-muted {
  opacity: 0.6;
}
</style>
