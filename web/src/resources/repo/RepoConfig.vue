<template>
  <CfgShell
    :dirty="dirty"
    :saving="saving"
    :disabled="disabled"
    @save="save"
    @reset="resetDraft"
  >
    <CfgGroup label-hidden>
      <CfgRow
        :label="serverId ? `${t('resources.repo.server')}: ${serverName || t('common.loading')}` : t('resources.repo.selectServer')"
        :description="t('resources.repo.serverDescription')"
      >
        <ResSelect
          type="Server"
          :selected="serverId"
          :disabled="disabled"
          clearable
          @select="(id: string) => set({ server_id: id || undefined })"
        />
      </CfgRow>
      <CfgRow
        :label="builderId ? `${t('resources.repo.builder')}: ${builderName || t('common.loading')}` : t('resources.repo.selectBuilder')"
        :description="t('resources.repo.builderDescription')"
      >
        <ResSelect
          type="Builder"
          :selected="builderId"
          :disabled="disabled"
          clearable
          @select="(id: string) => set({ builder_id: id || undefined })"
        />
      </CfgRow>
    </CfgGroup>

    <CfgGroup :label="t('resources.repo.source')">
      <CfgRow
        :label="t('resources.repo.gitProvider')"
        :description="t('resources.repo.gitProvider')"
      >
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
      <CfgRow
        :label="t('resources.repo.account')"
        :description="t('resources.repo.accountDescription')"
      >
        <AccountSelector
          type="Builder"
          :id="builderId"
          account-type="git"
          :provider="gitProvider"
          :model-value="gitAccount"
          :disabled="disabled"
          @update:model-value="(a: string) => set({ git_account: a })"
        />
      </CfgRow>
      <CfgRow :label="t('resources.repo.repo')" :description="t('resources.repo.repoDescription')">
        <CfgInput
          :model-value="repo"
          :placeholder="t('resources.repo.repoPlaceholder')"
          :disabled="disabled"
          @update:model-value="(v: string) => set({ repo: v })"
        />
      </CfgRow>
      <CfgRow :label="t('resources.repo.branch')" :description="t('resources.repo.branchDescription')">
        <CfgInput
          :model-value="branch"
          :placeholder="t('resources.repo.branchPlaceholder')"
          :disabled="disabled"
          @update:model-value="(v: string) => set({ branch: v })"
        />
      </CfgRow>
      <CfgRow :label="t('resources.repo.commit')" :description="t('resources.repo.commitDescription')">
        <CfgInput
          :model-value="commit"
          :placeholder="t('resources.repo.commit')"
          :disabled="disabled"
          @update:model-value="(v: string) => set({ commit: v })"
        />
      </CfgRow>
    </CfgGroup>

    <CfgGroup label-hidden>
      <CfgRow :label="t('resources.repo.path')" :description="t('resources.repo.pathDescription')">
        <CfgInput
          :model-value="path"
          :placeholder="t('resources.repo.pathPlaceholder')"
          :disabled="disabled"
          @update:model-value="(v: string) => set({ path: v })"
        />
      </CfgRow>
    </CfgGroup>

    <CfgGroup
      :label="t('resources.repo.environment')"
      :description="t('resources.repo.environmentDescription')"
    >
      <CfgCode
        :model-value="environment || '  # VARIABLE = value\n'"
        language="key_value"
        :readonly="disabled"
        @update:model-value="(v: string) => set({ environment: v })"
      />
      <CfgRow
        :label="t('resources.repo.envFilePath')"
        :description="t('resources.repo.envFilePathDescription')"
      >
        <CfgInput
          :model-value="envFilePath"
          placeholder=".env"
          :disabled="disabled"
          @update:model-value="(v: string) => set({ env_file_path: v })"
        />
      </CfgRow>
    </CfgGroup>

    <CfgGroup :label="t('resources.repo.onClone')" :description="t('resources.repo.onCloneDescription')">
      <SystemCommand
        :value="onClone"
        :disabled="disabled"
        @update:value="(v: Types.SystemCommand) => set({ on_clone: v })"
      />
    </CfgGroup>

    <CfgGroup :label="t('resources.repo.onPull')" :description="t('resources.repo.onPullDescription')">
      <SystemCommand
        :value="onPull"
        :disabled="disabled"
        @update:value="(v: Types.SystemCommand) => set({ on_pull: v })"
      />
    </CfgGroup>

    <CfgGroup
      :label="t('resources.common.webhooks')"
      :description="webhookDescription"
      :hidden="!showWebhooks"
    >
      <template #actions>
        <button type="button" class="ak-btn is-ghost" @click="showWebhooks = !showWebhooks">
          {{ showWebhooks ? "−" : "+" }}
        </button>
      </template>
      <RepoWebhookSection
        :id="id"
        :name="name"
        :integration="webhookIntegration"
        :id-or-name="webhookIdOrName"
        :enabled="webhookEnabled"
        :secret="webhookSecret"
        :branch="branch"
        :disabled="disabled"
        :paths="['pull', 'clone', 'build']"
        @update:integration="(v: 'Github' | 'Gitlab') => (webhookIntegration = v)"
        @update:id-or-name="(v: 'Id' | 'Name') => (webhookIdOrName = v)"
        @update:enabled="(v: boolean) => set({ webhook_enabled: v })"
        @update:secret="(v: string) => set({ webhook_secret: v })"
        @update:branch="(v: string) => set({ branch: v })"
      />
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
  </CfgShell>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import type { Types } from "@/api/komodo-client";
import { useListItem, usePermissions, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import AccountSelector from "@/components/config/AccountSelector.vue";
import ProviderSelector from "@/components/config/ProviderSelector.vue";
import LinksEditor from "@/components/config/LinksEditor.vue";
import SystemCommand from "@/components/config/SystemCommand.vue";
import RepoWebhookSection from "./RepoWebhookSection.vue";
import CfgShell from "../build/CfgShell.vue";
import CfgGroup from "../build/CfgGroup.vue";
import CfgRow from "../build/CfgRow.vue";
import CfgInput from "../build/CfgInput.vue";
import CfgCode from "../build/CfgCode.vue";
import ResSelect from "../build/ResSelect.vue";
import { useResourceT } from "../build/use-resource-t";
import { useDraft } from "../build/use-draft";

const props = defineProps<{
  id: string;
  name: string | undefined;
  config: Types.RepoConfig;
}>();

const t = useResourceT();
const perms = usePermissions({ type: "Repo", id: props.id });
const disabled = computed(() => !perms.value?.canWrite);

const {
  value: update,
  set: setUpdate,
  reset: resetDraft,
  dirty,
} = useDraft<Partial<Types.RepoConfig>>({
  key: `repo-${props.id}-update-v1`,
  defaultValue: {},
  readOnly: disabled,
});

const { mutateAsync, isPending: saving } = useWrite("UpdateRepo", {
  onSuccess: () => {
    toast(t("resources.common.saved"), "success");
  },
});

const showWebhooks = ref(true);

/** Webhook auth style: which header the Git provider sends (GitHub / GitLab). */
const webhookIntegration = ref<"Github" | "Gitlab">("Github");
/** Address the listener by Repo id (default) or by name. */
const webhookIdOrName = ref<"Id" | "Name">("Id");

function set(patch: Partial<Types.RepoConfig>) {
  setUpdate({ ...update.value, ...patch });
}

async function save() {
  if (!dirty.value || disabled.value) return;
  await mutateAsync({ id: props.id, config: update.value });
  resetDraft();
}

const serverId = computed(
  () => update.value.server_id ?? props.config.server_id ?? "",
);
const builderId = computed(
  () => update.value.builder_id ?? props.config.builder_id ?? "",
);

/**
 * Resolve the names of the *currently selected* Server / Builder, including
 * unsaved draft changes. `serverId` / `builderId` come from the draft first,
 * so reading `useListItem("Repo", props.id).info` here would show the stale
 * saved names until the user saves. `useListItem` is a pure cache lookup
 * (no observer), safe inside computed so the label updates with the draft.
 */
const serverName = computed(() => useListItem("Server", serverId.value)?.name ?? "");
const builderName = computed(() => useListItem("Builder", builderId.value)?.name ?? "");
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
const path = computed(() => update.value.path ?? props.config.path ?? "");
const environment = computed(
  () => update.value.environment ?? props.config.environment ?? "",
);
const envFilePath = computed(
  () => update.value.env_file_path ?? props.config.env_file_path ?? "",
);
const onClone = computed(
  () => update.value.on_clone ?? props.config.on_clone,
);
const onPull = computed(() => update.value.on_pull ?? props.config.on_pull);
const links = computed(() => update.value.links ?? props.config.links ?? []);
const webhookEnabled = computed(
  () => update.value.webhook_enabled ?? props.config.webhook_enabled ?? false,
);
const webhookSecret = computed(
  () => update.value.webhook_secret ?? props.config.webhook_secret ?? "",
);

const webhookDescription = computed(() =>
  t("resources.repo.webhookDescription", { integration: webhookIntegration.value }),
);
</script>

<style scoped>
.cfg-inline {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
</style>
