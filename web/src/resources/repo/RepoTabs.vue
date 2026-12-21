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
      <div class="repo-tab-panel">
        <p class="ak-small ak-muted">{{ t("resources.repo.tabs.alertsDescription") }}</p>
        <ul v-if="alerts.length" class="repo-tab-list">
          <li v-for="alert in alerts" :key="alertId(alert)">
            <RouterLink class="repo-tab-link" :to="`/alerts/${alertId(alert)}`">
              {{ alert.resolved ? t("alerts.resolved") : t("alerts.open") }} · {{ alertId(alert) }}
            </RouterLink>
          </li>
        </ul>
        <p v-else class="ak-small ak-muted">{{ t("alerts.noAlerts") }}</p>
      </div>
    </template>

    <template #panel-updates>
      <div class="repo-tab-panel">
        <ul v-if="updates.length" class="repo-tab-list">
          <li v-for="update in updates" :key="update.id">
            <RouterLink class="repo-tab-link" :to="`/updates/${update.id}`">
              {{ update.operation }} · {{ update.username || update.operator }}
            </RouterLink>
          </li>
        </ul>
        <p v-else class="ak-small ak-muted">{{ t("updates.noUpdates") }}</p>
      </div>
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
import { RouterLink } from "vue-router";
import type { Types } from "@/api/komodo-client";
import { useRead } from "@/lib/hooks";
import { Tabs, type TabItem } from "@/ui";
import { tabsViewKey } from "@/lib/tabs";
import { getUpdateQuery } from "../build/resource-kit";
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

/** An Alert is keyed by its Mongo `_id`, not by an `id` field. */
function alertId(alert: Types.Alert): string {
  return alert._id?.$oid ?? "";
}

/* Alerts / Updates: the recent entries targeting this Repo. */
const alertsQuery = useRead(
  "ListAlerts",
  { query: { "target.type": "Repo", "target.id": props.id } as never, limit: 10 } as never,
  { enabled: computed(() => view.value === "alerts") },
);
const alerts = computed(
  () =>
    (alertsQuery.data.value as Types.ListAlertsResponse | undefined)?.alerts ?? [],
);

const updatesQuery = useRead(
  "ListUpdates",
  {
    query: getUpdateQuery({ type: "Repo", id: props.id }),
    limit: 10,
  } as never,
  { enabled: computed(() => view.value === "updates") },
);
const updates = computed(
  () =>
    (updatesQuery.data.value as Types.ListUpdatesResponse | undefined)?.updates ?? [],
);
</script>

<style scoped>
.repo-tab-panel {
  display: grid;
  gap: 8px;
}

.repo-tab-list {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.repo-tab-link {
  color: var(--accent);
  text-decoration: none;
}

.repo-tab-link:hover {
  text-decoration: underline;
}
</style>
