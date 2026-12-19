<template>
  <div class="repo-header">
    <EntityHeader
      :title="repo?.name ?? id"
      :subtitle="subtitle"
      renamable
      :renamable-disabled="!canWrite"
      @rename="renameTo"
    >
      <template #icon>
        <ResourceIcon type="Repo" :size="20" />
      </template>

      <template #badges>
        <RepoState :id="id" />
        <TagList :tag-ids="repo?.tags ?? []" :max="3" />
      </template>

      <template #actions>
        <RefreshRepoCache :id="id" />
        <RepoExecutions :id="id" />
      </template>
    </EntityHeader>

    <div class="repo-header__info">
      <RepoInfo :id="id" />
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * Repo page header: the name with inline rename, the state badge, tags, the
 * refresh + execution actions and the Info block (targets, source, hash,
 * webhook).
 *
 * Ported from `komodo-main/ui/src/resources/repo/index.tsx`
 * (`ResourcePageHeader`) with the generic `ResourceHeader` collapsed into the
 * AzureKiln `EntityHeader` + `RepoInfo`. `RenameRepo` invalidates the lists
 * through `useWrite`, so the header updates from the same cache as the page.
 */
import { computed } from "vue";
import type { Types } from "@/api/komodo-client";
import { useListItem, usePermissions, useWrite } from "@/lib/hooks";
import { EntityHeader } from "@/ui";
import ResourceIcon from "@/components/common/ResourceIcon.vue";
import TagList from "@/components/common/TagList.vue";
import RepoState from "./RepoState.vue";
import RepoInfo from "./RepoInfo.vue";
import RepoExecutions from "./RepoExecutions.vue";
import RefreshRepoCache from "./RefreshRepoCache.vue";

const props = defineProps<{ id: string }>();

const repo = computed(
  () => useListItem("Repo", props.id) as Types.RepoListItem | undefined,
);
const perms = usePermissions({ type: "Repo", id: props.id });
const canWrite = computed(() => perms.value.canWrite);

const subtitle = computed(() => {
  const item = repo.value?.info;
  if (!item) return undefined;
  const parts = [item.repo, item.branch].filter(Boolean);
  return parts.length ? parts.join(" · ") : undefined;
});

const { mutate: rename } = useWrite("RenameRepo");

function renameTo(name: string) {
  if (!canWrite.value || !name || name === repo.value?.name) return;
  rename({ id: props.id, name });
}
</script>

<style scoped>
.repo-header {
  display: grid;
  gap: 14px;
  min-width: 0;
}

.repo-header__info {
  min-width: 0;
}
</style>
