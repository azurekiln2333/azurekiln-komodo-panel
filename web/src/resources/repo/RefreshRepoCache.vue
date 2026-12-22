<template>
  <div class="refresh-repo-cache">
    <button
      v-if="visible"
      type="button"
      class="ak-btn is-ghost"
      :disabled="pending"
      :title="t('resources.repo.executions.refresh')"
      :aria-label="t('resources.repo.executions.refresh')"
      @click="refresh"
    >
      <svg
        class="ak-icon"
        :class="{ 'ak-spin': pending }"
        viewBox="0 0 24 24"
        width="16"
        height="16"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M21 12a9 9 0 1 1-3-6.7M21 3v6h-6" />
      </svg>
    </button>
  </div>
</template>

<script setup lang="ts">
/**
 * "Refresh source file" button: re-reads the Repo's latest remote hash and
 * message now (`RefreshRepoCache`).
 *
 * Ported from `komodo-main/ui/src/components/refresh-cache-button.tsx` as
 * used by the Repo page. Hidden without Execute on the Repo, and for Repos
 * with no Server (nothing to query).
 */
import { computed } from "vue";
import type { Types } from "@/api/komodo-client";
import { useInvalidate, useListItem, usePermissions, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { useRepoText } from "./repo-text";

const props = defineProps<{ id: string }>();
const t = useRepoText();

const inv = useInvalidate();
const repo = computed(
  () => useListItem("Repo", props.id) as Types.RepoListItem | undefined,
);
const perms = usePermissions({ type: "Repo", id: props.id });
const canExecute = computed(() => perms.value.canExecute);
const visible = computed(() => canExecute.value && !!repo.value?.info?.server_id);

const { mutate, isPending } = useWrite("RefreshRepoCache", {
  onSuccess: () => {
    inv(["ListRepos"], ["GetRepo", { repo: props.id }], ["GetReposSummary"]);
    toast(t("resources.repo.executions.refreshed"), "success");
  },
});

const pending = computed(() => isPending.value);

function refresh() {
  if (visible.value) mutate({ repo: props.id });
}

defineExpose({ visible });
</script>

<style scoped>
.refresh-repo-cache {
  display: inline-flex;
}
</style>
