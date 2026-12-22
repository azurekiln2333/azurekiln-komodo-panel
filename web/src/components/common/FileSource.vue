<script setup lang="ts">
/**
 * "Where does this resource's config live?" indicator.
 *
 * Four possible sources, in precedence order: files on the host, a linked Repo
 * resource, an inline repo+branch (rendered as a link), or UI-defined. The
 * distinction matters during a deploy because it tells the operator whether
 * editing in the UI can even take effect.
 */
import { useI18n } from "@/i18n";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import ResourceIcon from "./ResourceIcon.vue";

export interface FileSourceInfo {
  linked_repo?: string;
  files_on_host?: boolean;
  repo?: string;
  /** HTTP link to the repository page. */
  repo_link?: string;
}

withDefaults(
  defineProps<{
    info: FileSourceInfo | undefined;
    loading?: boolean;
  }>(),
  { loading: false },
);

const { t } = useI18n();
</script>

<template>
  <span v-if="loading || !info" class="file-source ak-small ak-muted">
    <svg
      class="ak-icon ak-spin"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2.5"
      stroke-linecap="round"
      aria-hidden="true"
    >
      <path d="M21 12a9 9 0 1 1-6.2-8.56" />
    </svg>
  </span>

  <span v-else-if="info.files_on_host" class="file-source">
    <ResourceIcon type="Server" :size="15" />
    {{ t("fileSource.host") }}
  </span>

  <!-- `linked_repo` is an id: the link resolves and shows the Repo name. -->
  <ResourceLink
    v-else-if="info.linked_repo"
    :key="info.linked_repo"
    class="file-source"
    type="Repo"
    :id="info.linked_repo"
    :icon-size="15"
  />

  <a
    v-else-if="info.repo"
    class="file-source"
    :href="info.repo_link || undefined"
    target="_blank"
    rel="noreferrer noopener"
  >
    <ResourceIcon type="Repo" :size="15" />
    {{ info.repo }}
  </a>

  <span v-else class="file-source">
    <svg
      class="ak-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
    {{ t("fileSource.ui") }}
  </span>
</template>

<style scoped>
.file-source {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  color: var(--text-2);
  font-size: 12.5px;
  font-weight: 550;
}
</style>
