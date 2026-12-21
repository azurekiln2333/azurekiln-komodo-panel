<script setup lang="ts">
/**
 * Live banner of everything Komodo Core is currently executing:
 * Stack / Deployment / Repo deploys & pulls, Builds, Procedures, Actions
 * and (for admins) Global Auto Updates.
 *
 * Polls `ListActiveResources` every 10s and renders nothing when idle,
 * so the Dashboard stays calm when there is no work in flight.
 */
import { computed } from "vue";
import { Circle, Activity } from "@/ui/ak-icons";
import { Types } from "@/api/komodo-client";
import { useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { SectionCard, StatusBadge } from "@/ui";
import { ResourceLink } from "@/resources/shared/ResourceLink.vue";
import {
  stackStateIntention,
  deploymentStateIntention,
  buildStateIntention,
  repoStateIntention,
  procedureStateIntention,
  actionStateIntention,
  type ColorIntention,
} from "@/lib/color";

const { t } = useI18n();

const active = useRead(
  "ListActiveResources",
  {},
  { refetchInterval: 10_000 },
).data;

/** AzureKiln's five status tones, mapped from the shared ColorIntention. */
type StatusTone = "running" | "idle" | "building" | "error" | "warning" | "unknown";

interface ActiveEntry {
  /** Stable composite key: `${type}:${id}`. */
  key: string;
  type: Types.ResourceTarget["type"];
  id: string;
  label?: string;
  state: string;
  tone: StatusTone;
}

function toneOf(intention: ColorIntention): StatusTone {
  switch (intention) {
    case "Good":
      return "running";
    case "Warning":
      return "warning";
    case "Critical":
      return "error";
    case "Neutral":
      return "idle";
    case "None":
    case "Unknown":
    default:
      return "unknown";
  }
}

const entries = computed<ActiveEntry[]>(() => {
  const list: ActiveEntry[] = [];
  const data = active.value;
  if (!data) return list;

  for (const stack of data.stacks ?? []) {
    list.push({
      key: `Stack:${stack.id}`,
      type: "Stack",
      id: stack.id,
      state: stack.info.state,
      tone: toneOf(stackStateIntention(stack.info.state)),
    });
  }
  for (const deployment of data.deployments ?? []) {
    list.push({
      key: `Deployment:${deployment.id}`,
      type: "Deployment",
      id: deployment.id,
      state: deployment.info.state,
      tone: toneOf(deploymentStateIntention(deployment.info.state)),
    });
  }
  for (const build of data.builds ?? []) {
    list.push({
      key: `Build:${build.id}`,
      type: "Build",
      id: build.id,
      state: build.info.state,
      tone: toneOf(buildStateIntention(build.info.state)),
    });
  }
  for (const repo of data.repos ?? []) {
    list.push({
      key: `Repo:${repo.id}`,
      type: "Repo",
      id: repo.id,
      state: repo.info.state,
      tone: toneOf(repoStateIntention(repo.info.state)),
    });
  }
  for (const procedure of data.procedures ?? []) {
    list.push({
      key: `Procedure:${procedure.id}`,
      type: "Procedure",
      id: procedure.id,
      state: procedure.info.state,
      tone: toneOf(procedureStateIntention(procedure.info.state)),
    });
  }
  for (const action of data.actions ?? []) {
    list.push({
      key: `Action:${action.id}`,
      type: "Action",
      id: action.id,
      state: action.info.state,
      tone: toneOf(actionStateIntention(action.info.state)),
    });
  }
  for (const update of data.global_auto_updates ?? []) {
    list.push({
      key: `System:${update.id}`,
      type: "System",
      id: update.id,
      label: t("dashboard.active.globalAutoUpdate"),
      state: Types.ActionState.Running,
      tone: toneOf(actionStateIntention(Types.ActionState.Running)),
    });
  }

  return list;
});

const activeCount = computed(() => entries.value.length);
</script>

<template>
  <SectionCard
    v-if="activeCount > 0"
    class="dashboard-active"
    :title="t('dashboard.activeResources')"
  >
    <template #icon>
      <Circle
        class="dashboard-active__pulse"
        :size="13"
        fill="var(--ok)"
        stroke="var(--ok)"
      />
    </template>
    <template #actions>
      <span class="dashboard-active__live">
        <Activity :size="14" />
        {{ t("dashboard.inProgress") }} · {{ activeCount }}
      </span>
    </template>

    <TransitionGroup name="ak-fade" tag="div" class="dashboard-active__grid">
      <div v-for="entry in entries" :key="entry.key" class="dashboard-active__item">
        <ResourceLink
          v-if="entry.type !== 'System'"
          :type="entry.type"
          :id="entry.id"
          class="dashboard-active__link"
        />
        <span v-else class="dashboard-active__link">{{ entry.label }}</span>

        <div class="dashboard-active__meta">
          <StatusBadge :label="entry.state" :tone="entry.tone" />
          <span class="dashboard-active__type">
            {{
              entry.type === "System"
                ? t("dashboard.active.globalAutoUpdate")
                : t("resources.types." + entry.type)
            }}
          </span>
        </div>
      </div>
    </TransitionGroup>
  </SectionCard>
</template>

<style scoped>
.dashboard-active__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(260px, 100%), 1fr));
  gap: 8px;
}

.dashboard-active__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
  padding: 8px 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--panel-2);
  transition:
    border-color 160ms ease,
    background 160ms ease;
}

.dashboard-active__item:hover {
  border-color: var(--border-strong);
  background: var(--hover);
}

.dashboard-active__link {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 600;
}

.dashboard-active__meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}

.dashboard-active__type {
  font-size: 11px;
  color: var(--muted);
  text-transform: capitalize;
}

.dashboard-active__live {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--muted);
}

.dashboard-active__pulse {
  animation: dashboard-active-pulse 1.8s ease-in-out infinite;
}

@keyframes dashboard-active-pulse {
  0%,
  100% {
    opacity: 0.45;
    transform: scale(0.9);
  }
  50% {
    opacity: 1;
    transform: scale(1.1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .dashboard-active__pulse {
    animation: none;
  }
}
</style>
