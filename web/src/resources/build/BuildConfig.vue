<template>
  <CfgShell :show-save-bar="false">
    <CfgGroup label-hidden>
      <CfgRow
        :label="t('resources.build.builder')"
        :description="t('resources.build.builderDescription')"
      >
        <ResSelect
          type="Builder"
          :selected="builderId"
          :disabled="disabled"
          clearable
          @select="(id: string) => set({ builder_id: id })"
        />
      </CfgRow>
    </CfgGroup>

    <CfgGroup label-hidden>
      <CfgRow
        :label="t('resources.build.version')"
        :description="t('resources.build.versionDescription')"
      >
        <CfgInput
          :model-value="versionText"
          placeholder="0.0.0"
          :disabled="disabled"
          @update:model-value="onVersionInput"
        />
      </CfgRow>
      <CfgRow :description="t('resources.build.autoIncrementVersionDescription')">
        <template #label>{{ t("resources.build.autoIncrementVersion") }}</template>
        <CfgSwitch
          :model-value="autoIncrement"
          :disabled="disabled"
          :label="t('resources.build.autoIncrementVersion')"
          @update:model-value="(v: boolean) => set({ auto_increment_version: v })"
        />
      </CfgRow>
    </CfgGroup>

    <CfgGroup label-hidden>
      <CfgRow
        :label="t('resources.build.chooseMode')"
        :description="t('resources.build.chooseModeDescription')"
      >
        <CfgSelect
          :model-value="mode ?? ''"
          :options="modeOptions"
          :placeholder="t('resources.build.chooseMode')"
          :disabled="disabled"
          @update:model-value="onModeSelect"
        />
      </CfgRow>
    </CfgGroup>

    <CfgGroup
      v-if="mode === 'git'"
      :label="t('resources.build.source')"
      :hidden="!showGit"
    >
      <template #actions>
        <button type="button" class="ak-btn is-ghost" @click="showGit = !showGit">
          {{ showGit ? "−" : "+" }}
        </button>
      </template>
      <CfgRow :label="linkedRepoLabel" :description="t('resources.build.selectRepoDescription')">
        <ResSelect
          type="Repo"
          :selected="linkedRepo"
          :disabled="disabled"
          clearable
          @select="onLinkedRepoSelect"
        />
      </CfgRow>
      <template v-if="!linkedRepo">
        <CfgRow :label="t('resources.build.gitProvider')" :description="t('resources.build.gitProvider')">
          <div class="cfg-inline">
            <button
              type="button"
              class="ak-btn is-ghost"
              :disabled="disabled"
              @click="set({ git_https: !gitHttps })"
            >
              {{ gitHttps ? "https://" : "http://" }}
            </button>
            <ProviderSelector
              account-type="git"
              :model-value="gitProvider"
              :disabled="disabled"
              @update:model-value="(p: string) => set({ git_provider: p })"
            />
          </div>
        </CfgRow>
        <CfgRow :label="t('resources.build.account')" :description="t('resources.build.accountDescription')">
          <AccountSelector
            type="Builder"
            :id="builderId"
            account-type="git"
            :provider="gitProvider"
            :selected="gitAccount"
            :disabled="disabled"
            placeholder="None"
            @select="(a: string) => set({ git_account: a })"
          />
        </CfgRow>
        <CfgRow :label="t('resources.build.repo')" :description="t('resources.build.repoDescription')">
          <CfgInput
            :model-value="repo"
            :placeholder="t('resources.build.repo')"
            :disabled="disabled"
            @update:model-value="(v: string) => set({ repo: v })"
          />
        </CfgRow>
        <CfgRow :label="t('resources.build.cloneBranch')" :description="t('resources.build.cloneBranchDescription')">
          <CfgInput
            :model-value="branch"
            :placeholder="t('resources.build.cloneBranch')"
            :disabled="disabled"
            @update:model-value="(v: string) => set({ branch: v })"
          />
        </CfgRow>
        <CfgRow :label="t('resources.build.commit')" :description="t('resources.build.commitDescription')">
          <CfgInput
            :model-value="commit"
            :placeholder="t('resources.build.commit')"
            :disabled="disabled"
            @update:model-value="(v: string) => set({ commit: v })"
          />
        </CfgRow>
      </template>
    </CfgGroup>

    <CfgGroup
      v-if="mode === 'ui'"
      :label="t('resources.build.dockerfile')"
      :description="t('resources.build.dockerfileDescription')"
    >
      <CfgCode
        :model-value="dockerfileText"
        language="dockerfile"
        :readonly="disabled"
        @update:model-value="(v: string) => set({ dockerfile: v })"
      />
    </CfgGroup>

    <CfgGroup v-if="mode === 'git' || mode === 'host'" :label="t('resources.build.files')">
      <CfgRow
        :label="t('resources.build.buildPath')"
        :description="
          mode === 'host'
            ? t('resources.build.buildPathHostDescription')
            : t('resources.build.buildPathRepoDescription')
        "
      >
        <CfgInput
          :model-value="buildPath"
          placeholder="Dockerfile"
          :disabled="disabled"
          @update:model-value="(v: string) => set({ build_path: v })"
        />
      </CfgRow>
      <CfgRow
        :label="t('resources.build.dockerfilePath')"
        :description="t('resources.build.dockerfilePathDescription')"
      >
        <CfgInput
          :model-value="dockerfilePath"
          placeholder="Dockerfile"
          :disabled="disabled"
          @update:model-value="(v: string) => set({ dockerfile_path: v })"
        />
      </CfgRow>
    </CfgGroup>

    <CfgGroup :label="t('resources.build.registry')" :description="t('resources.build.registryDescription')">
      <button
        v-if="!disabled"
        type="button"
        class="ak-btn is-ghost cfg-registry-add"
        @click="addRegistry"
      >
        + {{ t("resources.build.addRegistry") }}
      </button>
      <div v-for="(registry, index) in registries" :key="index" class="cfg-registry">
        <ImageRegistryConfig
          :registry="registry"
          :image-name="imageName"
          :builder-id="builderId"
          :disabled="disabled"
          @update="(r: Types.ImageRegistryConfig) => setRegistry(index, r)"
          @remove="removeRegistry(index)"
        />
      </div>
    </CfgGroup>

    <CfgGroup :label="t('resources.build.tagging')">
      <CfgRow :label="t('resources.build.imageName')" :description="t('resources.build.imageNameDescription')">
        <CfgInput
          :model-value="imageNameOverride"
          :placeholder="t('resources.build.imageNamePlaceholder')"
          :disabled="disabled"
          @update:model-value="(v: string) => set({ image_name: v })"
        />
      </CfgRow>
      <CfgRow :label="t('resources.build.imageTag')" :description="t('resources.build.imageTagDescription')">
        <CfgInput
          :model-value="imageTag"
          :placeholder="t('resources.build.imageTagPlaceholder')"
          :disabled="disabled"
          @update:model-value="(v: string) => set({ image_tag: v })"
        />
      </CfgRow>
      <CfgRow :description="`:latest${tagPostfix}`">
        <template #label>{{ t("resources.build.includeLatestTag") }}</template>
        <CfgSwitch
          :model-value="includeLatestTag"
          :disabled="disabled"
          :label="t('resources.build.includeLatestTag')"
          @update:model-value="(v: boolean) => set({ include_latest_tag: v })"
        />
      </CfgRow>
      <CfgRow :description="`:X.Y.Z${tagPostfix} + :X.Y${tagPostfix} + :X${tagPostfix}`">
        <template #label>{{ t("resources.build.includeVersionTags") }}</template>
        <CfgSwitch
          :model-value="includeVersionTags"
          :disabled="disabled"
          :label="t('resources.build.includeVersionTags')"
          @update:model-value="(v: boolean) => set({ include_version_tags: v })"
        />
      </CfgRow>
      <CfgRow :description="`:ae8f8ff${tagPostfix}`">
        <template #label>{{ t("resources.build.includeCommitTag") }}</template>
        <CfgSwitch
          :model-value="includeCommitTag"
          :disabled="disabled"
          :label="t('resources.build.includeCommitTag')"
          @update:model-value="(v: boolean) => set({ include_commit_tag: v })"
        />
      </CfgRow>
      <CfgRow :description="t('resources.build.useBuildxDescription')">
        <template #label>{{ t("resources.build.useBuildx") }}</template>
        <CfgSwitch
          :model-value="useBuildx"
          :disabled="disabled"
          :label="t('resources.build.useBuildx')"
          @update:model-value="(v: boolean) => set({ use_buildx: v })"
        />
      </CfgRow>
    </CfgGroup>

    <CfgGroup :label="t('resources.build.preBuild')" :description="t('resources.build.preBuildDescription')">
      <SystemCommand
        :value="preBuild"
        :disabled="disabled"
        @update="(v: Types.SystemCommand) => set({ pre_build: v })"
      />
    </CfgGroup>

    <CfgGroup :label="t('resources.build.buildArgs')" :description="t('resources.build.buildArgsDescription')">
      <CfgCode
        :model-value="buildArgs || '  # VARIABLE = value\n'"
        language="key_value"
        :readonly="disabled"
        @update:model-value="(v: string) => set({ build_args: v })"
      />
    </CfgGroup>

    <CfgGroup :label="t('resources.build.secretArgs')" :description="t('resources.build.secretArgsDescription')">
      <CfgCode
        :model-value="secretArgs || '  # VARIABLE = value\n'"
        language="key_value"
        :readonly="disabled"
        @update:model-value="(v: string) => set({ secret_args: v })"
      />
    </CfgGroup>

    <CfgGroup :label="t('resources.build.labels')" :description="t('resources.build.labelsDescription')">
      <CfgCode
        :model-value="labels || '  # your.docker.label: value\n'"
        language="key_value"
        :readonly="disabled"
        @update:model-value="(v: string) => set({ labels: v })"
      />
    </CfgGroup>

    <CfgGroup :label="t('resources.build.extraArgs')" :description="t('resources.build.extraArgsDescription')">
      <div class="cfg-inline">
        <AddExtraArg
          type="Build"
          :disabled="disabled"
          @select="(value: string) => set({ extra_args: [...extraArgs, value] })"
        />
        <InputList
          v-if="extraArgs.length"
          :model-value="extraArgs"
          :disabled="disabled"
          mono
          placeholder="--extra-arg=value"
          @update:model-value="(v: string[]) => set({ extra_args: v })"
        />
      </div>
    </CfgGroup>

    <CfgGroup label-hidden>
      <CfgRow :label="t('resources.common.links')">
        <LinksEditor
          :model-value="links"
          :disabled="disabled"
          :add-label="t('resources.common.addLink')"
          @update:model-value="(v: string[]) => set({ links: v })"
        />
      </CfgRow>
    </CfgGroup>

    <CfgGroup
      v-if="mode === 'git'"
      :label="t('resources.common.webhooks')"
      :description="webhookDescription"
      :hidden="!showWebhooks"
    >
      <template #actions>
        <button type="button" class="ak-btn is-ghost" @click="showWebhooks = !showWebhooks">
          {{ showWebhooks ? "−" : "+" }}
        </button>
      </template>
      <WebhookSection
        :resource="webhookResource"
        :id="id"
        :name="name"
        id-or-name="Id"
        integration="Github"
        :branch="branch"
        :webhook-enabled="webhookEnabled"
        :webhook-secret="webhookSecret"
        :disabled="disabled"
        @update:branch="(v: string) => set({ branch: v })"
        @update:webhook-enabled="(v: boolean) => set({ webhook_enabled: v })"
        @update:webhook-secret="(v: string) => set({ webhook_secret: v })"
      />
    </CfgGroup>
  </CfgShell>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import type { Types } from "@/api/komodo-client";
import { usePermissions, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import AccountSelector from "@/components/config/AccountSelector.vue";
import ProviderSelector from "@/components/config/ProviderSelector.vue";
import ImageRegistryConfig from "@/components/config/ImageRegistryConfig.vue";
import LinksEditor from "@/components/config/LinksEditor.vue";
import SystemCommand from "@/components/config/SystemCommand.vue";
import AddExtraArg from "@/components/config/AddExtraArg.vue";
import InputList from "@/ui/InputList.vue";
import WebhookSection from "@/components/common/WebhookSection.vue";
import CfgShell from "./CfgShell.vue";
import CfgGroup from "./CfgGroup.vue";
import CfgRow from "./CfgRow.vue";
import CfgInput from "./CfgInput.vue";
import CfgCode from "./CfgCode.vue";
import CfgSelect from "./CfgSelect.vue";
import CfgSwitch from "./CfgSwitch.vue";
import ResSelect from "./ResSelect.vue";
import { useResourceT } from "./use-resource-t";
import { useDraft } from "./use-draft";
import {
  DEFAULT_BUILD_DOCKERFILE_CONTENTS,
  getBuildMode,
  versionInputValue,
  type BuildMode,
} from "./resource-kit";

const props = defineProps<{
  id: string;
  name: string | undefined;
  config: Types.BuildConfig;
}>();

const t = useResourceT();
const perms = usePermissions({ type: "Build", id: props.id });
const canWrite = computed(() => perms.value.canWrite);
// `canWrite` includes `ui_write_disabled` (also for admins).
const disabled = computed(() => !canWrite.value);

const {
  value: update,
  set: setUpdate,
  reset: resetDraft,
  dirty,
} = useDraft<Partial<Types.BuildConfig>>({
  key: `build-${props.id}-update-v1`,
  defaultValue: {},
  readOnly: disabled,
});

const { mutateAsync, isPending: _saving } = useWrite("UpdateBuild", {
  onSuccess: () => {
    toast(t("resources.common.saved"), "success");
  },
});

const showGit = ref(true);
const showWebhooks = ref(true);

const mode = computed<BuildMode>(() => getBuildMode(update.value, props.config));
const modeOptions = [
  { value: "ui", label: t("resources.build.mode.ui") },
  { value: "host", label: t("resources.build.mode.host") },
  { value: "git", label: t("resources.build.mode.git") },
];

function set(patch: Partial<Types.BuildConfig>) {
  setUpdate({ ...update.value, ...patch });
}

function reset() {
  resetDraft();
}
void reset;

async function save() {
  if (!dirty.value || disabled.value) return;
  await mutateAsync({ id: props.id, config: update.value });
  resetDraft();
}
void save;

function onModeSelect(next: string) {
  if (next === "host") {
    set({ files_on_host: true });
  } else if (next === "git") {
    set({
      files_on_host: false,
      repo: update.value.repo || props.config.repo || "namespace/repo",
    });
  } else if (next === "ui") {
    set({
      files_on_host: false,
      repo: "",
      dockerfile:
        update.value.dockerfile ||
        props.config.dockerfile ||
        DEFAULT_BUILD_DOCKERFILE_CONTENTS,
    });
  }
}

const builderId = computed(
  () => update.value.builder_id ?? props.config.builder_id ?? "",
);
const versionText = computed(() =>
  versionInputValue(
    (update.value.version ?? props.config.version) as
      | Types.Version
      | string
      | undefined,
  ),
);
const autoIncrement = computed(
  () =>
    update.value.auto_increment_version ??
    props.config.auto_increment_version ??
    true,
);
const dockerfileText = computed(
  () =>
    update.value.dockerfile ??
    props.config.dockerfile ??
    DEFAULT_BUILD_DOCKERFILE_CONTENTS,
);
const buildPath = computed(
  () => update.value.build_path ?? props.config.build_path ?? "",
);
const dockerfilePath = computed(
  () => update.value.dockerfile_path ?? props.config.dockerfile_path ?? "",
);
const linkedRepo = computed(
  () => update.value.linked_repo ?? props.config.linked_repo ?? "",
);
const gitProvider = computed(
  () => update.value.git_provider ?? props.config.git_provider ?? "github.com",
);
const gitHttps = computed(
  () => update.value.git_https ?? props.config.git_https ?? true,
);
const gitAccount = computed(
  () => update.value.git_account ?? props.config.git_account ?? "",
);
const repo = computed(() => update.value.repo ?? props.config.repo ?? "");
const branch = computed(
  () => update.value.branch ?? props.config.branch ?? "main",
);
const commit = computed(() => update.value.commit ?? props.config.commit ?? "");
const imageNameOverride = computed(
  () => update.value.image_name ?? props.config.image_name ?? "",
);
const imageName = computed(() => imageNameOverride.value || props.name || "");
const imageTag = computed(
  () => update.value.image_tag ?? props.config.image_tag ?? "",
);
const tagPostfix = computed(() => (imageTag.value ? `-${imageTag.value}` : ""));
const includeLatestTag = computed(
  () =>
    update.value.include_latest_tag ?? props.config.include_latest_tag ?? true,
);
const includeVersionTags = computed(
  () =>
    update.value.include_version_tags ??
    props.config.include_version_tags ??
    true,
);
const includeCommitTag = computed(
  () =>
    update.value.include_commit_tag ??
    props.config.include_commit_tag ??
    false,
);
const useBuildx = computed(
  () => update.value.use_buildx ?? props.config.use_buildx ?? false,
);
const preBuild = computed(() => update.value.pre_build ?? props.config.pre_build);
const buildArgs = computed(
  () => update.value.build_args ?? props.config.build_args ?? "",
);
const secretArgs = computed(
  () => update.value.secret_args ?? props.config.secret_args ?? "",
);
const labels = computed(() => update.value.labels ?? props.config.labels ?? "");
const extraArgs = computed(
  () => update.value.extra_args ?? props.config.extra_args ?? [],
);
const links = computed(() => update.value.links ?? props.config.links ?? []);
const webhookEnabled = computed(
  () => update.value.webhook_enabled ?? props.config.webhook_enabled ?? false,
);
const webhookSecret = computed(
  () => update.value.webhook_secret ?? props.config.webhook_secret ?? "",
);

const linkedRepoLabel = computed(() =>
  linkedRepo.value
    ? `${t("resources.build.repo")}: ${linkedRepo.value}`
    : t("resources.build.selectRepo"),
);

const webhookDescription = computed(() =>
  t("resources.build.webhookDescription", { integration: gitProvider.value }),
);

/**
 * The listener path for a Build is `/listener/build/...`: `WebhookSection`
 * declares only the Action / Procedure values, so the segment is widened
 * here rather than duplicating the widget.
 */
const webhookResource = "build" as unknown as "action" | "procedure";

const registries = computed(
  () => update.value.image_registry ?? props.config.image_registry ?? [],
);

function setRegistry(index: number, registry: Types.ImageRegistryConfig) {
  set({
    image_registry: registries.value.map((r, i) =>
      i === index ? registry : r,
    ),
  });
}

function removeRegistry(index: number) {
  set({ image_registry: registries.value.filter((_, i) => i !== index) });
}

function addRegistry() {
  set({
    image_registry: [
      ...registries.value,
      { domain: "", organization: "", account: "" },
    ],
  });
}

function onVersionInput(value: string) {
  // Stored as typed so partial input (eg. "1.") stays in the field; Core
  // also accepts the "x.y.z" string form.
  set({ version: value as unknown as Types.Version });
}

function onLinkedRepoSelect(id: string) {
  set({
    linked_repo: id,
    // Reset the manual git fields to their defaults, like the official UI.
    git_provider: "github.com",
    git_account: "",
    git_https: true,
    repo: id ? "" : "namespace/repo",
    branch: "main",
    commit: "",
  });
}
</script>

<style scoped>
.cfg-inline {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.cfg-registry {
  display: grid;
  gap: 8px;
  min-width: 0;
}

.cfg-registry-add {
  justify-self: start;
}
</style>