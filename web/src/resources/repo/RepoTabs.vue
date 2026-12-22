<template>
  <Tabs
    :tabs="tabs"
    :value="view"
    @update:value="(value: string) => setView(value as RepoTab)"
  >
    <template #panel-config>
      <RepoConfig
        v-if="repo?.config"
        :id="id"
        :name="repo.name"
        :config="repo.config"
      />
    </template>

    <template #panel-resources>
      <RepoResources :repo-id="id" />
    </template>

    <template #panel-alerts>
      <AlertList
        :query="alertsQuery"
        :show-all-link="alertsLink"
        large
      />
    </template>

    <template #panel-updates>
      <UpdatesSection type="Repo" :id="id" />
    </template>
  </Tabs>
</template>

<script setup lang="ts">
/**
 * Repo detail tabs: Config / Resources / Alerts / Updates.
 *
 * Ported from `komodo-main/ui/src/resources/repo/tabs.tsx` (which carries
 * Config + Resources, the generic `ResourcePage` adds the Alerts / Updates
 * tabs the other resource pages share). The remembered view is stored per
 * page kind (`lib/tabs`) and falls back to Config whenever the Resources
 * tab is unavailable (no linked resources known yet).
 *
 * Panel content crossfades through `Tabs`' `tab-fade` transition.
 */
import { computed, ref, watch } from "vue";
import type { Types } from "@/api/komodo-client";
import { useRead } from "@/lib/hooks";
import { Tabs, type TabItem } from "@/ui";
import { tabsViewKey } from "@/lib/tabs";
import AlertList from "@/components/alerts/AlertList.vue";
import UpdatesSection from "@/components/updates/UpdatesSection.vue";
import RepoConfig from "./RepoConfig.vue";
import RepoResources from "./RepoResources.vue";
import { useRepoText } from "./repo-text";

type RepoTab = "config" | "resources" | "alerts" | "updates";

const props = defineProps<{ id: string }>();
const t = useRepoText();

const STORAGE_KEY = tabsViewKey("repo");

function readStoredView(): RepoTab {
  try {
    if (typeof localStorage === "undefined") return "config";
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === "config" || raw === "resources" || raw === "alerts" || raw === "updates") {
      return raw;
    }
  } catch {
    /* storage unavailable */
  }
  return "config";
}

function writeStoredView(next: RepoTab) {
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(STORAGE_KEY, next);
  } catch {
    /* storage unavailable */
  }
}

const repoQuery = useRead("GetRepo", { repo: props.id }, { refetchInterval: 30_000 });
const repo = computed(
  () => repoQuery.data.value as Types.Repo | undefined,
);

/* Linked resources probe: the Resources tab is disabled when all three
 * lists answered empty, so a remembered Resources view isn't swapped in
 * before the data is known. */
const specific = () => ({ linked_repos: [props.id] });
const stacks = useRead("ListStacks", {
  query: { specific: specific() },
  limit: 1,
} as never).data;
const builds = useRead("ListBuilds", {
  query: { specific: specific() },
  limit: 1,
} as never).data;
const syncs = useRead("ListResourceSyncs", {
  query: { specific: specific() },
  limit: 1,
} as never).data;

const noResources = computed(() => {
  const s = stacks.value as unknown[] | undefined;
  const b = builds.value as unknown[] | undefined;
  const y = syncs.value as unknown[] | undefined;
  return !!s && !!b && !!y && s.length === 0 && b.length === 0 && y.length === 0;
});

const tabs = computed<TabItem[]>(() => [
  { value: "config", label: t("resources.repo.tabs.config") },
  {
    value: "resources",
    label: t("resources.repo.tabs.resources"),
    disabled: noResources.value,
  },
  { value: "alerts", label: t("resources.repo.tabs.alerts") },
  { value: "updates", label: t("resources.repo.tabs.updates") },
]);

const stored = ref<RepoTab>(readStoredView());
const view = computed<RepoTab>(() => {
  if (stored.value === "resources" && noResources.value) return "config";
  return stored.value;
});

function setView(next: RepoTab) {
  stored.value = next;
  writeStoredView(next);
}

watch(view, (resolved) => {
  if (resolved !== stored.value) {
    stored.value = resolved;
    writeStoredView(resolved);
  }
});

/** The same alert query + "view all" link the generic resource page uses. */
const alertsQuery = computed<Types.ListAlerts["query"]>(
  () =>
    ({
      "target.type": "Repo",
      "target.id": props.id,
    }) as Types.ListAlerts["query"],
);

const alertsLink = computed(() => `/alerts?type=Repo&id=${props.id}`);
</script>

<style scoped>
:deep(.alert-list) {
  min-width: 0;
}
</style>
