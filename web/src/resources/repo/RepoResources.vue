<template>
  <div class="repo-resources">
    <!-- Stacks -->
    <SectionCard :title="t('resources.repo.resources.stacks')" :loading="stacksLoading">
      <template #actions>
        <span class="ak-badge is-sm">{{ stacks.length }}</span>
      </template>
      <ul v-if="stacks.length" class="repo-resource-list">
        <li v-for="stack in stacks" :key="stack.id">
          <ResourceLink type="Stack" :id="stack.id" />
          <span class="ak-small ak-muted">{{ stack.name }}</span>
        </li>
      </ul>
      <p v-else class="ak-small ak-muted">{{ t("resources.common.empty") }}</p>
    </SectionCard>

    <!-- Builds -->
    <SectionCard :title="t('resources.repo.resources.builds')" :loading="buildsLoading">
      <template #actions>
        <span class="ak-badge is-sm">{{ builds.length }}</span>
      </template>
      <ul v-if="builds.length" class="repo-resource-list">
        <li v-for="build in builds" :key="build.id">
          <ResourceLink type="Build" :id="build.id" />
          <span class="ak-small ak-muted">{{ build.name }}</span>
        </li>
      </ul>
      <p v-else class="ak-small ak-muted">{{ t("resources.common.empty") }}</p>
    </SectionCard>

    <!-- Resource Syncs -->
    <SectionCard :title="t('resources.repo.resources.syncs')" :loading="syncsLoading">
      <template #actions>
        <span class="ak-badge is-sm">{{ syncs.length }}</span>
      </template>
      <ul v-if="syncs.length" class="repo-resource-list">
        <li v-for="sync in syncs" :key="sync.id">
          <ResourceLink type="ResourceSync" :id="sync.id" />
          <span class="ak-small ak-muted">{{ sync.name }}</span>
        </li>
      </ul>
      <p v-else class="ak-small ak-muted">{{ t("resources.common.empty") }}</p>
    </SectionCard>

    <p v-if="allEmpty" class="ak-small ak-muted">
      {{ t("resources.repo.resources.empty") }}
    </p>
  </div>
</template>

<script setup lang="ts">
/**
 * Resources linked to a Repo: Stacks, Builds and Resource Syncs whose
 * `linked_repos` contains this Repo id.
 *
 * Ported from `komodo-main/ui/src/resources/repo/resources.tsx`. The three
 * `List*` reads use the `specific.linked_repos` query filter and each row
 * links to the resource's own detail page.
 */
import { computed } from "vue";
import type { Types } from "@/api/komodo-client";
import { useRead } from "@/lib/hooks";
import { SectionCard } from "@/ui";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import { useRepoText } from "./repo-text";

const props = defineProps<{ repoId: string }>();
const t = useRepoText();

const specific = computed(() => ({ linked_repos: [props.repoId] }));

const stacksQuery = useRead("ListStacks", {
  query: { specific: specific.value },
  limit: 0,
} as never);
const buildsQuery = useRead("ListBuilds", {
  query: { specific: specific.value },
  limit: 0,
} as never);
const syncsQuery = useRead("ListResourceSyncs", {
  query: { specific: specific.value },
  limit: 0,
} as never);

const stacks = computed(
  () => (stacksQuery.data.value as Types.StackListItem[] | undefined) ?? [],
);
const builds = computed(
  () => (buildsQuery.data.value as Types.BuildListItem[] | undefined) ?? [],
);
const syncs = computed(
  () => (syncsQuery.data.value as Types.ResourceSyncListItem[] | undefined) ?? [],
);

const stacksLoading = computed(() => stacksQuery.isPending.value);
const buildsLoading = computed(() => buildsQuery.isPending.value);
const syncsLoading = computed(() => syncsQuery.isPending.value);

const allEmpty = computed(
  () =>
    !stacksLoading.value &&
    !buildsLoading.value &&
    !syncsLoading.value &&
    stacks.value.length === 0 &&
    builds.value.length === 0 &&
    syncs.value.length === 0,
);
</script>

<style scoped>
.repo-resources {
  display: grid;
  gap: 14px;
}

.repo-resource-list {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.repo-resource-list li {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
</style>
