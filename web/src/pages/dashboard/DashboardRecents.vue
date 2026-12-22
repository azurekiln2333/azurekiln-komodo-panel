<script setup lang="ts">
/**
 * Dashboard Recents mode: a summary donut card per resource type, beside the
 * resources the signed-in user viewed most recently.
 *
 * Recent ids come from `user.recents[type]`; ids the user can no longer read
 * (deleted, permission revoked) are pruned by `Create<type>` lists only when
 * a list is fetched, so the row renders `ResourceLink`s which resolve their
 * own names and drop unknown ids themselves.
 */
import { computed } from "vue";
import { useRead, useUser } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import {
  SIDEBAR_RESOURCES,
  usableResourcePath,
  type UsableResource,
} from "@/lib/targets";
import { ResourceLink } from "@/resources/shared/ResourceLink.vue";
import DashboardSummary, { type SummaryItem } from "./DashboardSummary.vue";
import NoResources from "./NoResources.vue";

const { t } = useI18n();

const user = useUser().data;

/** How many recents a type's row shows. */
const RECENTS_LIMIT = 6;

const recentsMap = computed<Record<string, string[]>>(
  () => (user.value?.recents ?? {}) as Record<string, string[]>,
);

/* One summary read per type, called once at setup so every card polls its own
 * `Get*Summary` RPC. Written explicitly rather than in a loop so each response
 * keeps its precise `ReadResponses[...]` type. */
const serversSummary = useRead("GetServersSummary", {}, { refetchInterval: 10_000 }).data;
const swarmsSummary = useRead("GetSwarmsSummary", {}, { refetchInterval: 10_000 }).data;
const stacksSummary = useRead("GetStacksSummary", {}, { refetchInterval: 10_000 }).data;
const deploymentsSummary = useRead("GetDeploymentsSummary", {}, { refetchInterval: 10_000 }).data;
const buildsSummary = useRead("GetBuildsSummary", {}, { refetchInterval: 10_000 }).data;
const reposSummary = useRead("GetReposSummary", {}, { refetchInterval: 10_000 }).data;
const proceduresSummary = useRead("GetProceduresSummary", {}, { refetchInterval: 10_000 }).data;
const actionsSummary = useRead("GetActionsSummary", {}, { refetchInterval: 10_000 }).data;
const syncsSummary = useRead("GetResourceSyncsSummary", {}, { refetchInterval: 10_000 }).data;
const buildersSummary = useRead("GetBuildersSummary", {}, { refetchInterval: 10_000 }).data;
const alertersSummary = useRead("GetAlertersSummary", {}, { refetchInterval: 10_000 }).data;

/** Containers are not a `UsableResource`; they get their own card below. */
const containersSummary = useRead("GetContainersSummary", {}, { refetchInterval: 10_000 }).data;

/**
 * Per-type summary buckets, mirroring Komodo's `useDashboardSummaryData` for
 * each resource type. Semantic chart tokens keep the donuts legible in both
 * themes.
 */
function summaryItems(
  type: UsableResource,
  tr: typeof t,
): SummaryItem[] {
  const n = (value: number | undefined) => value ?? 0;

  const good = "var(--chart-ok)";
  const idle = "var(--chart-idle)";
  const warn = "var(--chart-warn)";
  const busy = "var(--chart-accent)";
  const bad = "var(--chart-danger)";
  const unknown = "var(--chart-unknown)";

  switch (type) {
    case "Server": {
      const s = serversSummary.value;
      return [
        { label: tr("dashboard.statusHealthy"), value: n(s?.healthy), color: good },
        { label: tr("dashboard.statusWarning"), value: n(s?.warning), color: warn },
        { label: tr("dashboard.statusUnhealthy"), value: n(s?.unhealthy), color: bad },
        { label: tr("dashboard.statusDisabled"), value: n(s?.disabled), color: idle },
      ];
    }
    case "Swarm": {
      const s = swarmsSummary.value;
      return [
        { label: tr("dashboard.statusHealthy"), value: n(s?.healthy), color: good },
        {
          label: tr("dashboard.statusUnhealthy"),
          value: n(s?.unhealthy) + n(s?.down),
          color: bad,
        },
        { label: tr("dashboard.statusUnknown"), value: n(s?.unknown), color: unknown },
      ];
    }
    case "Stack": {
      const s = stacksSummary.value;
      return [
        { label: tr("dashboard.statusRunning"), value: n(s?.running), color: good },
        { label: tr("dashboard.statusStopped"), value: n(s?.stopped), color: warn },
        { label: tr("dashboard.statusUnhealthy"), value: n(s?.unhealthy), color: bad },
        { label: tr("dashboard.statusUnknown"), value: n(s?.unknown), color: unknown },
      ];
    }
    case "Deployment": {
      const s = deploymentsSummary.value;
      return [
        { label: tr("dashboard.statusRunning"), value: n(s?.running), color: good },
        { label: tr("dashboard.statusStopped"), value: n(s?.stopped), color: warn },
        { label: tr("dashboard.statusUnhealthy"), value: n(s?.unhealthy), color: bad },
        { label: tr("dashboard.statusUnknown"), value: n(s?.unknown), color: unknown },
      ];
    }
    case "Build": {
      const s = buildsSummary.value;
      return [
        { label: tr("dashboard.statusOk"), value: n(s?.ok), color: good },
        { label: tr("dashboard.statusBuilding"), value: n(s?.building), color: busy },
        { label: tr("dashboard.statusFailed"), value: n(s?.failed), color: bad },
        { label: tr("dashboard.statusUnknown"), value: n(s?.unknown), color: unknown },
      ];
    }
    case "Repo": {
      const s = reposSummary.value;
      return [
        { label: tr("dashboard.statusOk"), value: n(s?.ok), color: good },
        {
          label: tr("dashboard.statusBuilding"),
          value: n(s?.cloning) + n(s?.pulling) + n(s?.building),
          color: busy,
        },
        { label: tr("dashboard.statusFailed"), value: n(s?.failed), color: bad },
        { label: tr("dashboard.statusUnknown"), value: n(s?.unknown), color: unknown },
      ];
    }
    case "Procedure": {
      const s = proceduresSummary.value;
      return [
        { label: tr("dashboard.statusOk"), value: n(s?.ok), color: good },
        { label: tr("dashboard.statusRunning"), value: n(s?.running), color: busy },
        { label: tr("dashboard.statusFailed"), value: n(s?.failed), color: bad },
        { label: tr("dashboard.statusUnknown"), value: n(s?.unknown), color: unknown },
      ];
    }
    case "Action": {
      const s = actionsSummary.value;
      return [
        { label: tr("dashboard.statusOk"), value: n(s?.ok), color: good },
        { label: tr("dashboard.statusRunning"), value: n(s?.running), color: busy },
        { label: tr("dashboard.statusFailed"), value: n(s?.failed), color: bad },
        { label: tr("dashboard.statusUnknown"), value: n(s?.unknown), color: unknown },
      ];
    }
    case "ResourceSync": {
      const s = syncsSummary.value;
      return [
        { label: tr("dashboard.statusOk"), value: n(s?.ok), color: good },
        { label: tr("dashboard.statusSyncing"), value: n(s?.syncing), color: busy },
        { label: tr("dashboard.statusPending"), value: n(s?.pending), color: warn },
        { label: tr("dashboard.statusFailed"), value: n(s?.failed), color: bad },
        { label: tr("dashboard.statusUnknown"), value: n(s?.unknown), color: unknown },
      ];
    }
    case "Builder":
      return [
        { label: tr("dashboard.total"), value: n(buildersSummary.value?.total), color: good },
      ];
    case "Alerter":
      return [
        { label: tr("dashboard.total"), value: n(alertersSummary.value?.total), color: good },
      ];
  }
}

const containerItems = computed<SummaryItem[]>(() => {
  const s = containersSummary.value;
  return [
    { label: t("dashboard.statusRunning"), value: s?.running ?? 0, color: "var(--chart-ok)" },
    { label: t("dashboard.statusStopped"), value: s?.stopped ?? 0, color: "var(--chart-warn)" },
    { label: t("dashboard.statusUnhealthy"), value: s?.unhealthy ?? 0, color: "var(--chart-danger)" },
    { label: t("dashboard.statusUnknown"), value: s?.unknown ?? 0, color: "var(--chart-unknown)" },
  ];
});

interface TypeRow {
  type: UsableResource;
  name: string;
  to: string;
  items: SummaryItem[];
  recents: string[];
}

const rows = computed<TypeRow[]>(() =>
  SIDEBAR_RESOURCES.map((type) => ({
    type,
    name: t(`resources.types.${type}`),
    to: `/${usableResourcePath(type)}`,
    items: summaryItems(type, t),
    recents: (recentsMap.value[type] ?? []).slice(0, RECENTS_LIMIT),
  })),
);
</script>

<template>
  <div class="dashboard-recents">
    <NoResources />

    <section v-for="row in rows" :key="row.type" class="dashboard-recents__row">
      <DashboardSummary :name="row.name" :to="row.to" :items="row.items" />

      <div class="dashboard-recents__list">
        <header class="dashboard-recents__list-head">
          <span>{{ t("dashboard.recents") }}</span>
          <RouterLink :to="row.to" class="dashboard-recents__all">
            {{ t("common.viewAll") }}
          </RouterLink>
        </header>

        <TransitionGroup
          v-if="row.recents.length"
          name="ak-fade"
          tag="div"
          class="dashboard-recents__grid"
        >
          <ResourceLink
            v-for="id in row.recents"
            :key="`${row.type}:${id}`"
            :type="row.type"
            :id="id"
            class="dashboard-recents__item"
          />
        </TransitionGroup>

        <p v-else class="ak-small ak-muted dashboard-recents__empty">
          {{ t("common.empty") }}
        </p>
      </div>
    </section>

    <section class="dashboard-recents__row">
      <DashboardSummary
        :name="t('docker.containers')"
        to="/containers"
        :items="containerItems"
      />
      <div class="dashboard-recents__list">
        <header class="dashboard-recents__list-head">
          <span>{{ t("docker.containers") }}</span>
          <RouterLink to="/containers" class="dashboard-recents__all">
            {{ t("common.viewAll") }}
          </RouterLink>
        </header>
        <p class="ak-small ak-muted dashboard-recents__empty">
          {{ t("docker.description") }}
        </p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.dashboard-recents {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
  min-width: 0;
}

.dashboard-recents__row {
  display: grid;
  grid-template-columns: minmax(0, 340px) minmax(0, 1fr);
  align-items: start;
  gap: 14px;
  min-width: 0;
}

.dashboard-recents__list {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
  min-width: 0;
  padding-top: 2px;
}

.dashboard-recents__list-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
}

.dashboard-recents__all {
  margin-left: auto;
  color: var(--accent-text);
  font-size: 12px;
  font-weight: 500;
  text-decoration: none;
}

.dashboard-recents__all:hover {
  text-decoration: underline;
}

.dashboard-recents__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(200px, 100%), 1fr));
  gap: 8px;
}

.dashboard-recents__item {
  min-width: 0;
  max-width: 100%;
  padding: 8px 12px;
  overflow: hidden;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--panel);
  transition:
    border-color 140ms ease,
    background 140ms ease;
}

.dashboard-recents__item:hover {
  border-color: var(--border-strong);
  background: var(--panel-2);
}

.dashboard-recents__empty {
  margin: 0;
}

@media (max-width: 900px) {
  .dashboard-recents__row {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (prefers-reduced-motion: reduce) {
  .dashboard-recents__item {
    transition: none;
  }
}
</style>
