<script setup lang="ts">
/**
 * The Stack resource page tabs.
 *
 * Mirrors `komodo-main/ui/src/resources/stack/tabs.tsx`, plus the Swarm and
 * Alerts tabs the reference UI exposes for a Stack:
 *
 *  - Config    — `StackConfig` (the Stack's settings + compose files)
 *  - Info      — `StackInfo` (deployed / remote files, only for host/repo files)
 *  - Services  — `StackServices` (containers or Swarm services, batch executions)
 *  - Log       — `StackLog` (GetStackLog / SearchStackLog)
 *  - Swarm     — `StackSwarmInfo` (InspectStackSwarmInfo, Swarm Stacks only)
 *  - Alerts    — the Stack's alerts
 *  - Updates   — the Stack's updates
 *
 * Tabs which don't apply are disabled (or hidden) the way the reference UI
 * decides: Info only with files on host or in a repo, Log only while the
 * Stack is up and the user may read its logs, Terminals only for a Compose
 * Stack with a running service.
 */
import { computed, ref, watch } from "vue";
import { useI18n } from "@/i18n";
import { usePermissions } from "@/lib/hooks";
import { Tabs, type TabItem } from "@/ui";
import { stackTabsAvailability } from "./actions";
import { useStack, useStackServices } from "./use-stack";
import StackConfig from "./config/StackConfig.vue";
import StackInfo from "./info/StackInfo.vue";
import StackServices from "./services/StackServices.vue";
import StackLog from "./log/StackLog.vue";
import StackSwarmInfo from "./swarm/StackSwarmInfo.vue";
import AlertsList from "@/components/alerts/AlertList.vue";
import UpdatesSection from "@/components/updates/UpdatesSection.vue";
import TerminalSection from "@/components/terminal/TerminalSection.vue";

type StackTab = "Config" | "Info" | "Services" | "Log" | "Swarm" | "Alerts" | "Updates" | "Terminals";

const props = defineProps<{ id: string }>();

const { t } = useI18n();

const stack = useStack(() => props.id);
const services = useStackServices(() => props.id);
const perms = usePermissions({ type: "Stack", id: props.id });

const view = ref<StackTab>("Config");

const availability = computed(() =>
  stackTabsAvailability({
    state: stack.data.value?.info?.state,
    filesOnHost: !!stack.data.value?.config?.files_on_host,
    repo: !!stack.data.value?.config?.repo,
    linkedRepo: stack.data.value?.config?.linked_repo ?? "",
    permissionLevel: perms.value.level,
    specific: perms.value.specific,
  }),
);

const isSwarm = computed(
  () =>
    !!stack.data.value?.config?.swarm_id || !!stack.data.value?.info?.swarm_id,
);

const terminalDisabled = computed(() => {
  if (!perms.value.specificTerminal) return true;
  if (isSwarm.value) return true;
  const list = services.data.value ?? [];
  return !list.some((service) => service.container?.state === "running");
});

const tabs = computed<TabItem[]>(() => {
  const list: TabItem[] = [
    { value: "Config", label: t("resources.tabConfig") },
  ];
  if (!availability.value.hideInfo) {
    list.push({
      value: "Info",
      label: t("resources.tabInfo"),
      disabled: availability.value.infoDisabled,
      hint: availability.value.infoDisabled ? t("stacks.tabs.infoDisabledHint") : undefined,
    });
  }
  list.push({
    value: "Services",
    label: t("stacks.tabs.services"),
    count: stack.data.value?.info?.services?.length,
  });
  list.push({
    value: "Log",
    label: t("resources.tabLogs"),
    disabled: availability.value.hideLogs,
    hint: availability.value.hideLogs ? t("stacks.tabs.logDisabledHint") : undefined,
  });
  if (isSwarm.value) {
    list.push({ value: "Swarm", label: t("stacks.tabs.swarm") });
  }
  list.push(
    { value: "Alerts", label: t("resources.tabAlerts") },
    { value: "Updates", label: t("resources.tabUpdates") },
  );
  if (perms.value.specificTerminal && !isSwarm.value) {
    list.push({
      value: "Terminals",
      label: t("resources.tabTerminal"),
      disabled: terminalDisabled.value,
      hint: terminalDisabled.value ? t("stacks.tabs.terminalsDisabledHint") : undefined,
    });
  }
  return list;
});

/** Fall back to Config if the current tab disappears. */
watch(
  tabs,
  (list) => {
    if (!list.some((tab) => tab.value === view.value && !tab.disabled)) {
      view.value = "Config";
    }
  },
  { immediate: true },
);
</script>

<template>
  <div class="stack-tabs">
    <Tabs v-model:value="view" :tabs="tabs" :aria-label="t('stacks.tabs.ariaLabel')">
      <template #panel-Config>
        <StackConfig :id="props.id" />
      </template>
      <template #panel-Info>
        <StackInfo :id="props.id" />
      </template>
      <template #panel-Services>
        <StackServices :id="props.id" />
      </template>
      <template #panel-Log>
        <StackLog :id="props.id" />
      </template>
      <template #panel-Swarm>
        <StackSwarmInfo :id="props.id" />
      </template>
      <template #panel-Alerts>
        <div class="stack-tabs__alerts">
          <AlertsList
            :query="{ 'target.type': 'Stack', 'target.id': props.id }"
            :show-all-link="`/alerts?type=Stack&id=${props.id}`"
            large
          />
        </div>
      </template>
      <template #panel-Updates>
        <UpdatesSection type="Stack" :id="props.id" />
      </template>
      <template #panel-Terminals>
        <TerminalSection
          :target="{ type: 'Stack', params: { stack: props.id } }"
          :services="(services.data.value ?? []).map((service) => service.service)"
        />
      </template>
    </Tabs>
  </div>
</template>

<style scoped>
.stack-tabs {
  min-width: 0;
}

.stack-tabs__alerts {
  min-width: 0;
}
</style>
