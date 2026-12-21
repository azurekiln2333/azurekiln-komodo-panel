<template>
  <div class="repo-batch-executions">
    <ConfirmModal
      :open="open"
      :title="confirmTitle"
      :message="confirmMessage"
      :confirm-label="confirmTitle"
      :loading="pending"
      :danger="action === 'build'"
      @update:open="(v: boolean) => (open = v)"
      @confirm="run"
    />

    <button
      type="button"
      class="ak-btn is-ghost"
      :disabled="pending || !ids.length"
      :title="t('resources.repo.executions.batchPull')"
      @click="ask('pull')"
    >
      {{ t("resources.repo.executions.batchPull") }}
    </button>
    <button
      type="button"
      class="ak-btn is-ghost"
      :disabled="pending || !ids.length"
      :title="t('resources.repo.executions.batchClone')"
      @click="ask('clone')"
    >
      {{ t("resources.repo.executions.batchClone") }}
    </button>
    <button
      type="button"
      class="ak-btn is-primary"
      :disabled="pending || !ids.length"
      :title="t('resources.repo.executions.batchBuild')"
      @click="ask('build')"
    >
      {{ t("resources.repo.executions.batchBuild") }}
    </button>
    <span v-if="!ids.length" class="ak-small ak-muted">
      {{ t("resources.repo.executions.selectRepos") }}
    </span>
  </div>
</template>

<script setup lang="ts">
/**
 * Batch operations over selected Repo ids.
 *
 * Komodo's `BatchCloneRepo` / `BatchPullRepo` / `BatchBuildRepo` take a
 * multiline pattern matching ids, names, wildcards or `\regex\`, plus
 * optional tag ids. The bar formats the selected ids one per line (the
 * pattern form Core documents) and forwards the active tag filter
 * (`useTagsFilter`) as `tags`.
 *
 * Ported from the Repo `BatchExecutions` entry in
 * `komodo-main/ui/src/resources/repo/index.tsx`.
 */
import { computed, ref } from "vue";
import { useExecute, useTagsFilter } from "@/lib/hooks";
import { ConfirmModal } from "@/ui";
import { useRepoText } from "./repo-text";

type BatchAction = "clone" | "pull" | "build";

const props = withDefaults(
  defineProps<{
    /** Selected Repo ids; one pattern line per id. */
    ids: string[];
    /** Explicit pattern overriding `ids` when provided. */
    pattern?: string;
  }>(),
  { ids: () => [] },
);

const t = useRepoText();
/**
 * `useTagsFilter()` returns the computed ref itself with the helper methods
 * attached, so destructuring `{ tags }` yields the helpers object and not the
 * ref. Keep the ref and read it as `tags.value`.
 */
const tags = useTagsFilter();

const open = ref(false);
const action = ref<BatchAction>("pull");

const cloneExec = useExecute("BatchCloneRepo", {
  onSuccess: () => {
    open.value = false;
  },
});
const pullExec = useExecute("BatchPullRepo", {
  onSuccess: () => {
    open.value = false;
  },
});
const buildExec = useExecute("BatchBuildRepo", {
  onSuccess: () => {
    open.value = false;
  },
});

const pending = computed(
  () =>
    cloneExec.isPending.value ||
    pullExec.isPending.value ||
    buildExec.isPending.value,
);

const pattern = computed(() => {
  if (props.pattern && props.pattern.trim()) return props.pattern.trim();
  return props.ids.join("\n");
});

const confirmTitle = computed(() =>
  t(
    action.value === "clone"
      ? "resources.repo.executions.batchClone"
      : action.value === "pull"
        ? "resources.repo.executions.batchPull"
        : "resources.repo.executions.batchBuild",
  ),
);

const confirmMessage = computed(() =>
  t("resources.repo.executions.confirmBatch", {
    action: confirmTitle.value,
    count: props.ids.length,
    pattern: pattern.value,
  }),
);

function ask(next: BatchAction) {
  if (!props.ids.length && !props.pattern) return;
  action.value = next;
  open.value = true;
}

function run() {
  const payload = { pattern: pattern.value, tags: tags.value };
  if (action.value === "clone") cloneExec.mutate(payload);
  else if (action.value === "pull") pullExec.mutate(payload);
  else buildExec.mutate(payload);
}

defineExpose({ ask });
</script>

<style scoped>
.repo-batch-executions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
</style>
