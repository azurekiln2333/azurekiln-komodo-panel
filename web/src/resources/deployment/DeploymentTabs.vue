<script setup lang="ts">
/**
 * Deployment resource page tabs.
 *
 * Mirrors `komodo-main/ui/src/resources/deployment/tabs.tsx`:
 *  - Config   (`DeploymentConfig`)
 *  - Log      (`DeploymentLogSection` — tail + grep search)
 *  - Inspect  (`DeploymentInspectSection` — container / swarm service JSON)
 *  - Stats    (`DeploymentStatsSection` — live container stats)
 *  - Terminal (`TerminalSection` with a `Deployment` target)
 *  - Tasks    (Swarm mode only — the Swarm service's tasks)
 *  - Alerts   (alerts raised for this Deployment)
 *  - Updates  (the Komodo Updates recorded against this Deployment)
 *
 * Permission gating: Log needs `SpecificPermission.Logs`, Inspect needs
 * `SpecificPermission.Inspect`, Terminal needs `SpecificPermission.Terminal`,
 * matching the reference. Logs / Inspect are disabled when the deployment is
 * unknown / not deployed; Terminal is disabled for Swarm-mode deployments.
 */
import { computed, ref, watch } from "vue";
import {
  Activity,
  Bell,
  Braces,
  FileText,
  ListTodo,
  RefreshCcw,
  Settings,
  SquareTerminal,
} from "@/ui/ak-icons";
import type { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { usePermissions } from "@/lib/hooks";
import { Tabs, type TabItem } from "@/ui";
import DeploymentConfig from "@/resources/deployment/DeploymentConfig.vue";
import DeploymentLog from "@/resources/deployment/DeploymentLog.vue";
import DeploymentInspectSection from "@/resources/deployment/DeploymentInspectSection.vue";
import DeploymentStatsSection from "@/resources/deployment/DeploymentStatsSection.vue";
import DeploymentTasks from "@/resources/deployment/DeploymentTasks.vue";
import AlertList from "@/components/alerts/AlertList.vue";
import UpdatesSection from "@/components/updates/UpdatesSection.vue";
import {
  deploymentIsDownOrUnknown,
  deploymentIsUp,
} from "@/resources/deployment/deployment-utils";
import { deploymentStateIntention } from "@/resources/deployment/deployment-color";
import { useDeployment } from "@/resources/deployment/use-deployment";
import TerminalSection from "@/components/terminal/TerminalSection.vue";

type DeploymentView =
  | "Config"
  | "Log"
  | "Inspect"
  | "Stats"
  | "Terminal"
  | "Tasks"
  | "Alerts"
  | "Updates";

const props = defineProps<{ id: string }>();

const { t } = useI18n();
const deployment = useDeployment(props.id);

const info = computed(() => deployment.value?.info);
const state = computed(() => info.value?.state);
const isSwarm = computed(() => !!info.value?.swarm_id);

const permissions = usePermissions({ type: "Deployment", id: props.id });

const downOrUnknown = computed(() => deploymentIsDownOrUnknown(state.value));

const logsDisabled = computed(() => !permissions.value.specificLogs || downOrUnknown.value);
const inspectDisabled = computed(
  () => !permissions.value.specificInspect || downOrUnknown.value,
);
const terminalDisabled = computed(
  () => !permissions.value.specificTerminal || !deploymentIsUp(state.value) || isSwarm.value,
);

/** The `TerminalTarget` of a Deployment, as the terminal routes expect. */
const terminalTarget = computed<Types.TerminalTarget>(() => ({
  type: "Deployment",
  params: { deployment: props.id },
}));

const tabs = computed<TabItem[]>(() => {
  const items: TabItem[] = [
    { value: "Config", label: t("resources.tabConfig") },
    {
      value: "Log",
      label: t("resources.tabLogs"),
      disabled: logsDisabled.value,
      hint: t("permissions.logs"),
    },
    {
      value: "Inspect",
      label: t("resources.tabInspect"),
      disabled: inspectDisabled.value,
      hint: t("permissions.inspect"),
    },
    { value: "Stats", label: t("resources.tabStats") },
    {
      value: "Terminal",
      label: t("resources.tabTerminal"),
      disabled: terminalDisabled.value,
      hint: t("permissions.terminal"),
    },
  ];
  if (isSwarm.value) {
    items.push({ value: "Tasks", label: t("swarm.tabs.tasks") });
  }
  items.push(
    { value: "Alerts", label: t("resources.tabAlerts") },
    { value: "Updates", label: t("resources.tabUpdates") },
  );
  return items;
});

const view = ref<DeploymentView>("Config");

watch(
  tabs,
  (current) => {
    if (!current.some((tab) => tab.value === view.value)) view.value = "Config";
  },
  { immediate: true },
);

/** The tab bar's accent reflects the deployment's health. */
const tone = computed(() => deploymentStateIntention(state.value, info.value?.update_available));
</script>

<template>
  <div class="deploy-tabs" :data-intent="tone">
    <Tabs
      :value="view"
      :tabs="tabs"
      :aria-label="t('resources.types.Deployment')"
      @update:value="view = $event as DeploymentView"
    >
      <template #tab-icon-Config><Settings :size="14" /></template>
      <template #tab-icon-Log><FileText :size="14" /></template>
      <template #tab-icon-Inspect><Braces :size="14" /></template>
      <template #tab-icon-Stats><Activity :size="14" /></template>
      <template #tab-icon-Terminal><SquareTerminal :size="14" /></template>
      <template #tab-icon-Tasks><ListTodo :size="14" /></template>
      <template #tab-icon-Alerts><Bell :size="14" /></template>
      <template #tab-icon-Updates><RefreshCcw :size="14" /></template>

      <template #panel-Config>
        <DeploymentConfig :id="id" />
      </template>
      <template #panel-Log>
        <DeploymentLog :deployment-id="id" :disabled="logsDisabled" />
      </template>
      <template #panel-Inspect>
        <DeploymentInspectSection :deployment-id="id" />
      </template>
      <template #panel-Stats>
        <DeploymentStatsSection :deployment-id="id" />
      </template>
      <template #panel-Terminal>
        <TerminalSection :target="terminalTarget" :title="t('resources.tabTerminal')" />
      </template>
      <template #panel-Tasks>
        <DeploymentTasks :deployment-id="id" />
      </template>
      <template #panel-Alerts>
        <AlertList
          :query="{ 'target.type': 'Deployment', 'target.id': id }"
          :show-all-link="`/alerts?type=Deployment&id=${id}`"
          large
        />
      </template>
      <template #panel-Updates>
        <UpdatesSection type="Deployment" :id="id" show-operator />
      </template>
    </Tabs>
  </div>
</template>

<style scoped>
.deploy-tabs {
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}
</style>
