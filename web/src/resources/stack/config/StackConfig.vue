<script setup lang="ts">
/**
 * The Stack's Config tab: the compose source (UI / files on host / git repo),
 * the environment, the tracked config files, the deploy behaviour, the
 * commands and the webhook settings — the full `StackConfig` surface.
 *
 * Mirrors `komodo-main/ui/src/resources/stack/config/index.tsx`, including its
 * three modes: the fields a mode doesn't use are reset by `setMode`, so a Stack
 * never ends up with both a repo and inline contents.
 */
import { computed } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import {
  useInvalidate,
  useLocalDraft,
  usePermissions,
  useRead,
  useWrite,
} from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { useStack, useStackServiceNames } from "../use-stack";
import { DEFAULT_STACK_FILE_CONTENTS, stackMode, type StackMode } from "../actions";
import { Button, Panel, Pill, Switch } from "@/ui";
import StackCodeEditor from "./StackCodeEditor.vue";
import StackConfigFiles from "./StackConfigFiles.vue";
import StackSystemCommand from "./StackSystemCommand.vue";
import StackExtraArgs from "./StackExtraArgs.vue";
import StackDeployTarget from "./StackDeployTarget.vue";
import StackLinksEditor from "./StackLinksEditor.vue";
import StackWebhookSection from "./StackWebhookSection.vue";

const props = defineProps<{ id: string }>();

const { t } = useI18n();
const inv = useInvalidate();

const stack = useStack(() => props.id);
const services = useStackServiceNames(() => props.id);
const swarmsExist = useRead("ListSwarms", {}, { refetchInterval: false });

const perms = usePermissions({ type: "Stack", id: props.id });
const canWrite = computed(() => perms.value.canWrite);

const config = computed(() => stack.data.value?.config);
const name = computed(() => stack.data.value?.name ?? props.id);

/**
 * The unsaved update, kept per user in localStorage: a draft survives a
 * reload, and is dropped on save.
 */
const { draft: update, setDraft, removeDraft } = useLocalDraft<Partial<Types.StackConfig>>({
  key: `stack-${props.id}-update-v1`,
  defaultValue: {},
  readOnly: computed(() => !canWrite.value),
});

const { mutateAsync: updateStack, isPending: saving } = useWrite("UpdateStack");

/** `ui_write_disabled` locks writes for everyone, an admin included. */
const disabled = computed(() => !canWrite.value);

function set(patch: Partial<Types.StackConfig>) {
  setDraft({ ...update.value, ...patch });
}

/** The value of a field: the draft's, else the saved config's. */
function value<K extends keyof Types.StackConfig>(key: K): Types.StackConfig[K] | undefined {
  return (update.value[key] ?? config.value?.[key]) as Types.StackConfig[K] | undefined;
}

function bool<K extends keyof Types.StackConfig>(key: K): boolean {
  return Boolean(update.value[key] ?? config.value?.[key] ?? false);
}

const mode = computed(() =>
  stackMode({
    files_on_host: update.value.files_on_host ?? config.value?.files_on_host,
    file_contents: update.value.file_contents ?? config.value?.file_contents,
    repo: update.value.repo ?? config.value?.repo,
    linked_repo: update.value.linked_repo ?? config.value?.linked_repo,
  }),
);

const swarmId = computed(() => value("swarm_id"));
const serverId = computed(() => value("server_id"));
const isSwarm = computed(() => !!swarmId.value);

function setMode(next: StackMode | undefined) {
  if (next === "host") {
    set({ files_on_host: true });
    return;
  }
  if (next === "repo") {
    set({
      files_on_host: false,
      repo: update.value.repo || config.value?.repo || "namespace/repo",
    });
    return;
  }
  if (next === "ui") {
    set({
      files_on_host: false,
      repo: "",
      file_contents:
        update.value.file_contents ||
        config.value?.file_contents ||
        DEFAULT_STACK_FILE_CONTENTS,
    });
    return;
  }
  set({ files_on_host: false, repo: "", file_contents: "" });
}

const runBuild = computed(() => bool("run_build"));
const autoUpdate = computed(() => bool("auto_update"));
const pollForUpdates = computed(() => bool("poll_for_updates"));
const autoOrPollUpdates = computed(() => autoUpdate.value || pollForUpdates.value);

const dirty = computed(() => Object.keys(update.value).length > 0);

async function save() {
  if (!dirty.value) return;
  try {
    await updateStack({ id: props.id, config: update.value });
    removeDraft();
    inv(["GetStack"], ["ListStacks"]);
    toast(t("common.savedToast"), "success");
  } catch {
    // `useWrite` already showed the error.
  }
}

const modeOptions = computed(() => [
  { value: "ui" as StackMode, label: t("stacks.config.modeUi") },
  { value: "host" as StackMode, label: t("stacks.config.modeHost") },
  { value: "repo" as StackMode, label: t("stacks.config.modeRepo") },
]);

/** A `ListSwarms` answer drives whether the Swarm picker shows at all. */
const hasSwarms = computed(() => !!swarmsExist.data.value?.length);

const allServices = computed(() => services.value);
</script>

<template>
  <div v-if="config" class="stack-config">
    <Panel :title="t('stacks.config.title')">
      <div class="stack-config__mode">
        <span class="ak-label">{{ t("stacks.config.mode") }}</span>
        <div class="ak-segmented" role="group" :aria-label="t('stacks.config.mode')">
          <button
            v-for="option in modeOptions"
            :key="option.value"
            type="button"
            :class="{ 'is-active': mode === option.value }"
            :disabled="disabled"
            :aria-pressed="mode === option.value"
            @click="setMode(option.value)"
          >
            {{ option.label }}
          </button>
        </div>
        <span class="ak-hint">{{ t("stacks.config.modeHint") }}</span>
      </div>

      <!-- Deploy target -->
      <StackDeployTarget
        :swarm-id="swarmId"
        :server-id="serverId"
        :has-swarms="hasSwarms"
        :disabled="disabled"
        @update="set"
      />

      <!-- Source: UI defined -->
      <div v-if="mode === 'ui'" class="stack-config__block">
        <header class="ak-config-section-head"><h3 class="ak-config-section-title">{{ t("stacks.config.composeFile") }}</h3></header>

        <p class="ak-hint">{{ t("stacks.config.composeFileHint") }}</p>
        <StackCodeEditor
          :value="value('file_contents') || DEFAULT_STACK_FILE_CONTENTS"
          language="yaml"
          filename="compose.yaml"
          :read-only="disabled"
          height="420px"
          :aria-label="t('stacks.config.composeFile')"
          @update:value="set({ file_contents: $event })"
        />
      </div>

      <!-- Source: files on host / git repo -->
      <template v-if="mode === 'host' || mode === 'repo'">
        <div v-if="mode === 'host'" class="stack-config__block">
          <header class="ak-config-section-head"><h3 class="ak-config-section-title">{{ t("stacks.config.files") }}</h3></header>
          <label class="ak-field">
            <span class="ak-label">{{ t("stacks.config.runDirectory") }}</span>
            <input
              class="ak-input ak-mono"
              type="text"
              :value="value('run_directory')"
              :placeholder="t('stacks.config.runDirectoryPlaceholder')"
              :disabled="disabled"
              @input="set({ run_directory: ($event.target as HTMLInputElement).value })"
            />
            <span class="ak-hint">{{ t("stacks.config.runDirectoryHint", { name }) }}</span>
          </label>
          <StackExtraArgs
            :field-label="t('stacks.config.filePaths')"
            :values="value('file_paths') ?? []"
            placeholder="compose.yaml"
            :disabled="disabled"
            :description="t('stacks.config.filePathsHint')"
            @update:values="set({ file_paths: $event })"
          />
        </div>

        <div v-if="mode === 'repo'" class="stack-config__block">
          <header class="ak-config-section-head"><h3 class="ak-config-section-title">{{ t("stacks.config.source") }}</h3></header>
          <label class="ak-field">
            <span class="ak-label">{{ t("stacks.config.linkedRepo") }}</span>
            <input
              class="ak-input ak-mono"
              type="text"
              :value="value('linked_repo')"
              :placeholder="t('stacks.config.linkedRepoPlaceholder')"
              :disabled="disabled"
              @input="set({ linked_repo: ($event.target as HTMLInputElement).value })"
            />
            <span class="ak-hint">{{ t("stacks.config.linkedRepoHint") }}</span>
          </label>
          <label class="ak-field">
            <span class="ak-label">{{ t("stacks.config.repo") }}</span>
            <input
              class="ak-input ak-mono"
              type="text"
              :value="value('repo')"
              placeholder="namespace/repo"
              :disabled="disabled"
              @input="set({ repo: ($event.target as HTMLInputElement).value })"
            />
            <span class="ak-hint">{{ t("stacks.config.repoHint") }}</span>
          </label>
          <label class="ak-field">
            <span class="ak-label">{{ t("stacks.config.branch") }}</span>
            <input
              class="ak-input ak-mono"
              type="text"
              :value="value('branch')"
              placeholder="main"
              :disabled="disabled"
              @input="set({ branch: ($event.target as HTMLInputElement).value })"
            />
          </label>
          <label class="ak-field">
            <span class="ak-label">{{ t("stacks.config.commit") }}</span>
            <input
              class="ak-input ak-mono"
              type="text"
              :value="value('commit')"
              :placeholder="t('stacks.config.commitPlaceholder')"
              :disabled="disabled"
              @input="set({ commit: ($event.target as HTMLInputElement).value })"
            />
          </label>
          <label class="ak-field">
            <span class="ak-label">{{ t("stacks.config.clonePath") }}</span>
            <input
              class="ak-input ak-mono"
              type="text"
              :value="value('clone_path')"
              :placeholder="t('stacks.config.clonePathPlaceholder')"
              :disabled="disabled"
              @input="set({ clone_path: ($event.target as HTMLInputElement).value })"
            />
          </label>
          <Switch
            :model-value="bool('reclone')"
            :label="t('stacks.config.reclone')"
            :hint="t('stacks.config.recloneHint')"
            :disabled="disabled"
            @update:model-value="set({ reclone: $event })"
          />
          <label class="ak-field">
            <span class="ak-label">{{ t("stacks.config.runDirectory") }}</span>
            <input
              class="ak-input ak-mono"
              type="text"
              :value="value('run_directory')"
              placeholder="path/to/folder"
              :disabled="disabled"
              @input="set({ run_directory: ($event.target as HTMLInputElement).value })"
            />
            <span class="ak-hint">{{ t("stacks.config.runDirectoryRepoHint") }}</span>
          </label>
          <StackExtraArgs
            :field-label="t('stacks.config.filePaths')"
            :values="value('file_paths') ?? []"
            placeholder="compose.yaml"
            :disabled="disabled"
            :description="t('stacks.config.filePathsHint')"
            @update:values="set({ file_paths: $event })"
          />
        </div>
      </template>

      <!-- Environment -->
      <div class="stack-config__block">
        <header class="ak-config-section-head"><h3 class="ak-config-section-title">{{ t("stacks.config.environment") }}</h3></header>

          <p class="ak-hint">
          {{ t(isSwarm ? "stacks.config.environmentSwarmHint" : "stacks.config.environmentHint") }}
        </p>
        <label class="ak-field">
          <span class="ak-label">{{ t("stacks.config.envFilePath") }}</span>
          <input
            class="ak-input ak-mono"
            type="text"
            :value="value('env_file_path')"
            placeholder=".env"
            :disabled="disabled"
            @input="set({ env_file_path: ($event.target as HTMLInputElement).value })"
          />
        </label>
        <StackCodeEditor
          :value="value('environment') ?? ''"
          language="key_value"
          filename=".env"
          :read-only="disabled"
          height="220px"
          :aria-label="t('stacks.config.environment')"
          @update:value="set({ environment: $event })"
        />
      </div>

      <!-- Additional env files (host / repo modes only) -->
      <div v-if="mode === 'host' || mode === 'repo'" class="stack-config__block">
        <header class="ak-config-section-head"><h3 class="ak-config-section-title">{{ t("stacks.config.additionalEnvFiles") }}</h3></header>

        <p class="ak-hint">{{ t("stacks.config.additionalEnvFilesHint") }}</p>
        <StackExtraArgs
          :field-label="t('stacks.config.additionalEnvFiles')"
          :values="(value('additional_env_files') ?? []).map((file) => (typeof file === 'string' ? file : file.path))"
          placeholder=".env"
          :disabled="disabled"
          @update:values="
            set({
              additional_env_files: $event.map((path) => ({ path, track: true })),
            })
          "
        />
      </div>

      <!-- Tracked config files -->
      <div class="stack-config__block">
        <header class="ak-config-section-head"><h3 class="ak-config-section-title">{{ t("stacks.config.configFiles") }}</h3></header>

        <p class="ak-hint">{{ t("stacks.config.configFilesHint") }}</p>
        <StackConfigFiles
          :services="allServices"
          :value="value('config_files')"
          :disabled="disabled"
          @update:value="set({ config_files: $event })"
        />
      </div>

      <!-- Auto update -->
      <div class="stack-config__block">
        <header class="ak-config-section-head"><h3 class="ak-config-section-title">{{ t("stacks.config.autoUpdate") }}</h3></header>
        <Switch
          :model-value="autoUpdate"
          :label="t('stacks.config.autoUpdateLabel')"
          :hint="t('stacks.config.autoUpdateHint')"
          :disabled="disabled"
          @update:model-value="set({ auto_update: $event })"
        />
        <Switch
          :model-value="autoUpdate || pollForUpdates"
          :label="t('stacks.config.pollForUpdates')"
          :hint="t('stacks.config.pollForUpdatesHint')"
          :disabled="disabled || autoUpdate"
          @update:model-value="set({ poll_for_updates: $event })"
        />
        <Switch
          v-if="autoOrPollUpdates"
          :model-value="bool('auto_update_all_services')"
          :label="t('stacks.config.autoUpdateAllServices')"
          :hint="t('stacks.config.autoUpdateAllServicesHint')"
          :disabled="disabled || !autoUpdate"
          @update:model-value="set({ auto_update_all_services: $event })"
        />
      </div>

      <!-- Deploy behaviour -->
      <div class="stack-config__block">
        <header class="ak-config-section-head"><h3 class="ak-config-section-title">{{ t("stacks.config.deploy") }}</h3></header>
        <Switch
          v-if="!isSwarm"
          :model-value="bool('auto_pull')"
          :label="t('stacks.config.autoPull')"
          :hint="t('stacks.config.autoPullHint')"
          :disabled="disabled"
          @update:model-value="set({ auto_pull: $event })"
        />
        <template v-if="!isSwarm">
          <Switch
            :model-value="runBuild"
            :label="t('stacks.config.runBuild')"
            :hint="t('stacks.config.runBuildHint')"
            :disabled="disabled"
            @update:model-value="set({ run_build: $event })"
          />
          <StackExtraArgs
            v-if="runBuild"
            :field-label="t('stacks.config.buildExtraArgs')"
            :values="value('build_extra_args') ?? []"
            placeholder="--extra-arg=value"
            :disabled="disabled"
            :description="t('stacks.config.buildExtraArgsHint')"
            :suggestions-type="'StackBuild'"
            @update:values="set({ build_extra_args: $event })"
          />
        </template>
        <Switch
          :model-value="bool('force_recreate')"
          :label="t('stacks.config.forceRecreate')"
          :hint="t(isSwarm ? 'stacks.config.forceRecreateSwarmHint' : 'stacks.config.forceRecreateHint')"
          :disabled="disabled"
          @update:model-value="set({ force_recreate: $event })"
        />
        <Switch
          :model-value="bool('destroy_before_deploy')"
          :label="t('stacks.config.destroyBeforeDeploy')"
          :hint="t(isSwarm ? 'stacks.config.destroyBeforeDeploySwarmHint' : 'stacks.config.destroyBeforeDeployHint')"
          :disabled="disabled"
          @update:model-value="set({ destroy_before_deploy: $event })"
        />
      </div>

      <!-- Ignore services -->
      <div class="stack-config__block">
        <header class="ak-config-section-head"><h3 class="ak-config-section-title">{{ t("stacks.config.ignoreServices") }}</h3></header>

        <p class="ak-hint">{{ t("stacks.config.ignoreServicesHint") }}</p>
        <div class="stack-config__chips">
          <button
            v-for="service in allServices"
            :key="service"
            type="button"
            class="ak-badge is-sm"
            :class="{ 'is-primary': value('ignore_services')?.includes(service) }"
            :aria-pressed="!!value('ignore_services')?.includes(service)"
            :disabled="disabled"
            @click="
              set({
                ignore_services: value('ignore_services')?.includes(service)
                  ? (value('ignore_services') ?? []).filter((s) => s !== service)
                  : [...(value('ignore_services') ?? []), service],
              })
            "
          >
            {{ service }}
          </button>
          <span v-if="!allServices.length" class="ak-small ak-muted">
            {{ t("stacks.config.noServices") }}
          </span>
        </div>
      </div>

      <!-- Commands -->
      <div class="stack-config__block">
        <header class="ak-config-section-head"><h3 class="ak-config-section-title">{{ t("stacks.config.preDeploy") }}</h3></header>

        <p class="ak-hint">{{ t("stacks.config.preDeployHint") }}</p>
        <StackSystemCommand
          :value="value('pre_deploy')"
          :disabled="disabled"
          @update:value="set({ pre_deploy: $event })"
        />
      </div>

      <div class="stack-config__block">
        <header class="ak-config-section-head"><h3 class="ak-config-section-title">{{ t("stacks.config.postDeploy") }}</h3></header>

        <p class="ak-hint">{{ t("stacks.config.postDeployHint") }}</p>
        <StackSystemCommand
          :value="value('post_deploy')"
          :disabled="disabled"
          @update:value="set({ post_deploy: $event })"
        />
      </div>

      <!-- Wrapper -->
      <div class="stack-config__block">
        <header class="ak-config-section-head"><h3 class="ak-config-section-title">{{ t("stacks.config.wrapper") }}</h3></header>

        <p class="ak-hint">{{ t("stacks.config.wrapperHint") }}</p>
        <StackCodeEditor
          :value="value('compose_cmd_wrapper') ?? ''"
          language="shell"
          :read-only="disabled"
          height="140px"
          :aria-label="t('stacks.config.wrapper')"
          @update:value="set({ compose_cmd_wrapper: $event })"
        />
        <div class="stack-config__chips">
          <button
            v-for="command in isSwarm
              ? ['config', 'deploy']
              : ['config', 'build', 'pull', 'up', 'run']"
            :key="command"
            type="button"
            class="ak-badge is-sm"
            :class="{ 'is-primary': value('compose_cmd_wrapper_include')?.includes(command) }"
            :aria-pressed="!!value('compose_cmd_wrapper_include')?.includes(command)"
            :disabled="disabled"
            @click="
              set({
                compose_cmd_wrapper_include: value('compose_cmd_wrapper_include')?.includes(command)
                  ? (value('compose_cmd_wrapper_include') ?? []).filter((c) => c !== command)
                  : [...(value('compose_cmd_wrapper_include') ?? []), command],
              })
            "
          >
            {{ command }}
          </button>
        </div>
      </div>

      <!-- Extra args -->
      <div class="stack-config__block">
        <header class="ak-config-section-head"><h3 class="ak-config-section-title">{{ t("stacks.config.extraArgs") }}</h3></header>

        <p class="ak-hint">
          {{ t(isSwarm ? "stacks.config.extraArgsSwarmHint" : "stacks.config.extraArgsHint") }}
        </p>
        <StackExtraArgs
          :field-label="t('stacks.config.extraArgs')"
          :values="value('extra_args') ?? []"
          placeholder="--extra-arg=value"
          :disabled="disabled"
          :suggestions-type="'Stack'"
          @update:values="set({ extra_args: $event })"
        />
      </div>

      <!-- Project name -->
      <div class="stack-config__block">
        <header class="ak-config-section-head"><h3 class="ak-config-section-title">{{ t("stacks.config.projectName") }}</h3></header>
        <label class="ak-field">
          <span class="ak-label">{{ t("stacks.config.projectName") }}</span>
          <input
            class="ak-input ak-mono"
            type="text"
            :value="value('project_name')"
            :placeholder="t('stacks.config.projectNamePlaceholder')"
            :disabled="disabled"
            @input="set({ project_name: ($event.target as HTMLInputElement).value })"
          />
          <span class="ak-hint">{{ t("stacks.config.projectNameHint") }}</span>
        </label>
      </div>

      <!-- Alerts -->
      <div class="stack-config__block">
        <header class="ak-config-section-head"><h3 class="ak-config-section-title">{{ t("stacks.config.alerts") }}</h3></header>
        <Switch
          :model-value="bool('send_alerts')"
          :label="t('stacks.config.sendAlerts')"
          :hint="t(isSwarm ? 'stacks.config.sendAlertsSwarmHint' : 'stacks.config.sendAlertsHint')"
          :disabled="disabled"
          @update:model-value="set({ send_alerts: $event })"
        />
        <Switch
          :model-value="bool('send_unhealthy_alerts')"
          :label="t('stacks.config.sendUnhealthyAlerts')"
          :hint="t(isSwarm ? 'stacks.config.sendUnhealthyAlertsSwarmHint' : 'stacks.config.sendUnhealthyAlertsHint')"
          :disabled="disabled"
          @update:model-value="set({ send_unhealthy_alerts: $event })"
        />
      </div>

      <!-- Links -->
      <div class="stack-config__block">
        <header class="ak-config-section-head"><h3 class="ak-config-section-title">{{ t("stacks.config.links") }}</h3></header>
        <StackLinksEditor
          :values="value('links') ?? []"
          :disabled="disabled"
          @update:values="set({ links: $event })"
        />
      </div>

      <!-- Webhooks -->
      <div v-if="mode === 'repo'" class="stack-config__block">
        <header class="ak-config-section-head"><h3 class="ak-config-section-title">{{ t("stacks.config.webhooks") }}</h3></header>
        <StackWebhookSection
          :stack-id="props.id"
          :name="name"
          :branch="value('branch')"
          :enabled="bool('webhook_enabled')"
          :force-deploy="bool('webhook_force_deploy')"
          :secret="value('webhook_secret')"
          :git-provider="value('git_provider')"
          :disabled="disabled"
          @update="set"
        />
      </div>

      <Pill v-if="dirty" small tone="warn">{{ t("common.unsavedChanges") }}</Pill>
    </Panel>

    <!-- Save bar -->
    <div v-if="!disabled" class="ak-save-bar is-bleed">
      <span v-if="dirty" class="ak-dirty-note">{{ t("common.unsavedChanges") }}</span>
      <span class="ak-spacer" />
      <Button :disabled="!dirty || saving" @click="removeDraft">
        {{ t("common.reset") }}
      </Button>
      <Button variant="primary" :disabled="!dirty || saving" @click="save">
        {{ saving ? t("common.saving") : t("common.save") }}
      </Button>
    </div>

    <p v-else class="ak-small ak-muted">{{ t("stacks.config.readOnly") }}</p>
  </div>
</template>

<style scoped>
.stack-config {
  display: grid;
  gap: 16px;
  min-width: 0;
}

.stack-config__mode {
  display: grid;
  gap: 6px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border);
}

.stack-config__block {
  display: grid;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid var(--border);
}

.stack-config__block:first-of-type {
  border-top: none;
  padding-top: 0;
}

.stack-config__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.stack-config__chips .ak-badge {
  cursor: pointer;
  border: 1px solid var(--border);
  background: var(--panel);
  color: var(--text-2);
}

.stack-config__chips .ak-badge.is-primary {
  background: var(--accent-weak);
  border-color: var(--accent);
  color: var(--accent-text);
}

.stack-config__chips .ak-badge:disabled {
  cursor: default;
  opacity: 0.6;
}

.stack-config .ak-field {
  display: grid;
  gap: 6px;
  max-width: 640px;
}

.stack-config .ak-label {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-2);
}

.stack-config .ak-hint {
  font-size: 12px;
  color: var(--muted);
  line-height: 1.55;
}
</style>
