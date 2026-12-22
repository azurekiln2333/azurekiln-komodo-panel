<template>
  <div class="repo-info">
    <!-- Server / Builder targets -->
    <div v-if="serverId || builderId" class="repo-info__row">
      <span class="repo-info__label">{{ t("resources.repo.targets") }}</span>
      <div class="repo-info__value">
        <RouterLink
          v-if="serverId"
          class="repo-info__link"
          :to="`/servers/${encodeURIComponent(serverId)}`"
        >
          {{ serverName || serverId }}
        </RouterLink>
        <RouterLink
          v-if="builderId"
          class="repo-info__link"
          :to="`/builders/${encodeURIComponent(builderId)}`"
        >
          {{ builderName || builderId }}
        </RouterLink>
      </div>
    </div>

    <!-- Git repo + branch -->
    <div v-if="repoPath || branch" class="repo-info__row">
      <span class="repo-info__label">{{ t("resources.repo.source") }}</span>
      <div class="repo-info__value">
        <a
          v-if="repoLink"
          class="repo-info__link"
          :href="repoLink"
          target="_blank"
          rel="noopener noreferrer"
        >
          {{ repoPath || repoLink }}
        </a>
        <span v-else-if="repoPath">{{ repoPath }}</span>
        <span v-if="branch" class="ak-badge is-sm ak-nowrap">
          <svg
            class="ak-icon"
            viewBox="0 0 24 24"
            width="12"
            height="12"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M6 4v12a3 3 0 0 0 3 3h6a3 3 0 0 0 3-3V9M6 4a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Zm12 5-2.5 2.5M18 9l2.5 2.5" />
          </svg>
          {{ branch }}
        </span>
      </div>
    </div>

    <!-- Latest remote hash vs the built / cloned one -->
    <div class="repo-info__row">
      <span class="repo-info__label">{{ t("resources.repo.table.hash") }}</span>
      <div class="repo-info__value">
        <HashCompare
          :last-hash="builtHash || latestHash"
          :last-message="builtMessage || latestMessage"
          :latest-hash="latestHash"
          :latest-message="latestMessage"
        />
      </div>
    </div>

    <!-- Webhook URL -->
    <div class="repo-info__row">
      <span class="repo-info__label">{{ t("resources.common.webhook") }}</span>
      <div class="repo-info__value repo-info__webhook">
        <code class="repo-info__url">{{ webhookUrl }}</code>
        <CopyButton :content="webhookUrl" />
      </div>
    </div>

    <!-- Open in Git -->
    <div v-if="repoLink" class="repo-info__row">
      <span class="repo-info__label">{{ t("resources.repo.openInGit") }}</span>
      <div class="repo-info__value">
        <a
          class="repo-info__link"
          :href="repoLink"
          target="_blank"
          rel="noopener noreferrer"
        >
          {{ repoLink }} ↗
        </a>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * Repo `Info` block: the resources the Repo is bound to (Server / Builder),
 * its Git source + branch, the latest-vs-built commit hash comparison, the
 * webhook URL the provider POSTs to, and an "Open in Git" link.
 *
 * Ported from `komodo-main/ui/src/resources/repo/index.tsx` (`Info.Target`,
 * `Info.Source`, `Info.Branch`) plus the hash comparison and webhook URL the
 * Repo page shows. The names of the bound Server / Builder come from the
 * `ListRepos` list item (it carries `server_name` / `builder_name`, saving two
 * extra requests); everything else comes from the full `GetRepo`.
 */
import { computed } from "vue";
import { RouterLink } from "vue-router";
import type { Types } from "@/api/komodo-client";
import { useListItem, useRead } from "@/lib/hooks";
import { CopyButton } from "@/ui";
import HashCompare from "@/components/common/HashCompare.vue";
import { webhookPath } from "@/lib/webhook";
import { useRepoText } from "./repo-text";

const props = defineProps<{ id: string }>();
const t = useRepoText();

const full = useRead("GetRepo", { repo: props.id }, { refetchInterval: 30_000 });
const fullRepo = computed(() => full.data.value as Types.Repo | undefined);
const listItem = computed(
  () => useListItem("Repo", props.id) as Types.RepoListItem | undefined,
);

const config = computed(() => fullRepo.value?.config);
const info = computed(() => fullRepo.value?.info);

const serverId = computed(() => config.value?.server_id ?? "");
const serverName = computed(() => listItem.value?.info?.server_name);
const builderId = computed(() => config.value?.builder_id ?? "");
const builderName = computed(() => listItem.value?.info?.builder_name);

const repoPath = computed(() => config.value?.repo ?? listItem.value?.info?.repo ?? "");
const branch = computed(() => config.value?.branch ?? listItem.value?.info?.branch ?? "");
const repoLink = computed(() => listItem.value?.info?.repo_link);

const latestHash = computed(() => info.value?.latest_hash);
const latestMessage = computed(() => info.value?.latest_message);
const builtHash = computed(() => info.value?.built_hash);
const builtMessage = computed(() => info.value?.built_message);

/** The webhook URL a Git provider POSTs to for this Repo (pull / clone / build). */
const webhookUrl = computed(() => {
  const base = typeof window !== "undefined" ? window.location.origin : "";
  const path = webhookPath(
    "repo",
    { idOrName: "Id", id: props.id, name: fullRepo.value?.name },
    "pull",
  );
  return `${base}/listener${path}`;
});
</script>

<style scoped>
.repo-info {
  display: grid;
  gap: 10px;
  min-width: 0;
}

.rp-info-grid > .repo-info {
  grid-column: 1 / -1;
}

.repo-info__row {
  display: grid;
  grid-template-columns: 110px minmax(0, 1fr);
  gap: 10px;
  align-items: center;
  min-width: 0;
}

@media (max-width: 767.98px) {
  .repo-info__row {
    grid-template-columns: minmax(0, 1fr);
    align-items: start;
    gap: 2px;
  }
}

.repo-info__label {
  color: var(--muted);
  font-size: 12px;
}

.repo-info__value {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.repo-info__link {
  color: var(--accent);
  text-decoration: none;
  overflow-wrap: anywhere;
}

.repo-info__link:hover {
  text-decoration: underline;
}

.repo-info__webhook {
  gap: 6px;
}

.repo-info__url {
  flex: 1 1 auto;
  min-width: 0;
  padding: 6px 8px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--panel);
  font-size: 12px;
  overflow-wrap: anywhere;
}
</style>
