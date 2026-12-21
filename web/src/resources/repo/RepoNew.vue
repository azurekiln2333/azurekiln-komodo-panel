<template>
  <Modal
    :open="open"
    :title="t('resources.repo.new.title')"
    :subtitle="t('resources.repo.new.subtitle')"
    @update:open="(v: boolean) => (open = v)"
  >
    <FormField :label="t('resources.common.name')" :id="'repo-new-name'">
      <input
        id="repo-new-name"
        v-model="name"
        class="ak-input"
        type="text"
        autocomplete="off"
        spellcheck="false"
        :placeholder="t('resources.repo.new.namePlaceholder')"
        @keydown.enter.prevent="submit"
      />
    </FormField>

    <FormField :label="t('resources.repo.gitProvider')">
      <input
        v-model="gitProvider"
        class="ak-input"
        type="text"
        autocomplete="off"
        spellcheck="false"
        placeholder="github.com"
      />
    </FormField>

    <FormField :label="t('resources.repo.repo')">
      <input
        v-model="repoPath"
        class="ak-input"
        type="text"
        autocomplete="off"
        spellcheck="false"
        :placeholder="t('resources.repo.repoPlaceholder')"
      />
    </FormField>

    <FormField :label="t('resources.repo.branch')">
      <input
        v-model="branch"
        class="ak-input"
        type="text"
        autocomplete="off"
        spellcheck="false"
        :placeholder="t('resources.repo.branchPlaceholder')"
      />
    </FormField>

    <FormField :label="t('resources.repo.builder')" :hint="t('resources.repo.builderDescription')">
      <ResSelect
        type="Builder"
        :selected="builderId"
        clearable
        @select="(id: string) => (builderId = id)"
      />
    </FormField>

    <template #footer>
      <button type="button" class="ak-btn" :disabled="creating" @click="open = false">
        {{ t("resources.common.cancel") }}
      </button>
      <button
        type="button"
        class="ak-btn is-primary"
        :disabled="creating || !name.trim() || !repoPath.trim()"
        @click="submit"
      >
        {{ t("resources.common.create") }}
      </button>
    </template>
  </Modal>

  <button type="button" class="ak-btn is-primary" @click="show">
    {{ t("resources.repo.new.title") }}
  </button>
</template>

<script setup lang="ts">
/**
 * "New Repo" dialog (`CreateRepo`).
 *
 * Ported from `komodo-main/ui/src/resources/new/index.tsx` as used by the Repo
 * page (`New: ({ serverId }) => <NewResource type="Repo" config={...} />`).
 * Pre-fills `server_id` when opened from a Server page and `builder_id` when
 * opened from a Builder page, matching Komodo's `config` / `copyConfig`
 * callbacks. Only the fields the Repo config needs to be useful up-front are
 * shown; the Rest (path, env, on_clone/on_pull, webhooks, links) is edited in
 * the Config tab afterwards.
 */
import { ref } from "vue";
import type { Types } from "@/api/komodo-client";
import { useInvalidate, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { FormField, Modal } from "@/ui";
import ResSelect from "../build/ResSelect.vue";
import { useRepoText } from "./repo-text";

const props = withDefaults(
  defineProps<{
    serverId?: string;
    builderId?: string;
  }>(),
  { serverId: undefined, builderId: undefined },
);

const emit = defineEmits<{ created: [repo: Types.Repo] }>();

const t = useRepoText();

const open = ref(false);
const name = ref("");
const gitProvider = ref("github.com");
const repoPath = ref("");
const branch = ref("main");
const builderId = ref(props.builderId ?? "");

const invalidate = useInvalidate();

const { mutateAsync, isPending: creating } = useWrite("CreateRepo", {
  onSuccess: (repo: Types.Repo) => {
    toast(t("resources.repo.new.created", { name: repo.name }), "success");
    open.value = false;
    reset();
    emit("created", repo);
  },
});

function reset() {
  name.value = "";
  gitProvider.value = "github.com";
  repoPath.value = "";
  branch.value = "main";
  builderId.value = props.builderId ?? "";
}

function show() {
  reset();
  open.value = true;
}

async function submit() {
  if (creating.value || !name.value.trim()) return;
  const config: Partial<Types.RepoConfig> = {
    git_provider: gitProvider.value.trim() || "github.com",
    git_https: true,
    branch: branch.value.trim() || "main",
    repo: repoPath.value.trim(),
  };
  if (props.serverId) config.server_id = props.serverId;
  if (builderId.value) config.builder_id = builderId.value;

  const created = await mutateAsync({
    name: name.value.trim(),
    config,
  } as never);
  invalidate(["ListRepos"], ["GetReposSummary"]);
  return created as unknown as Types.Repo;
}

defineExpose({ show });
</script>

<style scoped>
/* The trigger button is rendered next to the dialog; Modal teleports. */
</style>
