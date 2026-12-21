<script setup lang="ts">
/**
 * Swarm resource page tabs: Config, the Docker sub-views (Nodes / Stacks /
 * Services / Tasks / Configs / Secrets / Networks), Inspect, and the Komodo
 * Stacks & Deployments hosted on the Swarm.
 *
 * Mirrors `komodo-main/ui/src/resources/swarm/tabs.tsx` and
 * `komodo-main/ui/src/resources/swarm/docker/index.tsx`, with a
 * `<Transition name="tab-fade">` between panels.
 */
import { computed, ref, watch, type Component } from "vue";
import {
  Boxes,
  Braces,
  FileCog,
  KeyRound,
  Layers,
  ListTodo,
  Network,
  Rocket,
  Server as ServerIcon,
  Settings,
} from "@/ui/ak-icons";
import { Types } from "@/api/komodo-client";
import { usePermissions, useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { EmptyState, Tabs, type TabItem } from "@/ui";
import { useSwarm } from "@/resources/swarm/use-swarm";
import SwarmConfig from "@/resources/swarm/SwarmConfig.vue";
import SwarmNodes from "@/resources/swarm/SwarmNodes.vue";
import SwarmStacks from "@/resources/swarm/SwarmStacks.vue";
import SwarmServices from "@/resources/swarm/SwarmServices.vue";
import SwarmTasks from "@/resources/swarm/SwarmTasks.vue";
import SwarmSecretsOrConfigs from "@/resources/swarm/SwarmSecretsOrConfigs.vue";
import SwarmNetworks from "@/resources/swarm/SwarmNetworks.vue";
import SwarmHostedResources from "@/resources/swarm/SwarmHostedResources.vue";
import InspectRequest from "@/resources/swarm/InspectRequest.vue";

type SwarmView =
  | "Config"
  | "Nodes"
  | "Stacks"
  | "Services"
  | "Tasks"
  | "Configs"
  | "Secrets"
  | "Networks"
  | "Resources"
  | "Inspect";

const props = defineProps<{ id: string }>();

const { t } = useI18n();
const swarm = useSwarm(props.id);
const state = computed(() => swarm.value?.info.state ?? Types.SwarmState.Unknown);

const perms = usePermissions({ type: "Swarm", id: props.id });
const specificInspect = computed(() => perms.value.specificInspect);

const view = ref<SwarmView>("Config");
/** Search shared across the Docker sub-views, as in the original UI. */
const search = ref("");

const stacks = useRead(
  "ListStacks",
  () => ({ query: { specific: { swarm_ids: [props.id] } }, limit: 1 }),
);
const deployments = useRead(
  "ListDeployments",
  () => ({ query: { specific: { swarm_ids: [props.id] } }, limit: 1 }),
);
/** Known once both lists loaded: until then the tab stays usable. */
const noResources = computed(
  () =>
    !!stacks.data.value &&
    !!deployments.data.value &&
    !stacks.data.value.length &&
    !deployments.data.value.length,
);

const tabs = computed<TabItem[]>(() => {
  const items: TabItem[] = [
    { value: "Config", label: t("swarm.tabs.config") },
    { value: "Nodes", label: t("swarm.tabs.nodes") },
    { value: "Stacks", label: t("swarm.tabs.stacks") },
    { value: "Services", label: t("swarm.tabs.services") },
    { value: "Tasks", label: t("swarm.tabs.tasks") },
    { value: "Configs", label: t("swarm.tabs.configs") },
    { value: "Secrets", label: t("swarm.tabs.secrets") },
    { value: "Networks", label: t("swarm.tabs.networks") },
  ];
  if (!noResources.value) {
    items.push({ value: "Resources", label: t("swarm.tabs.resources") });
  }
  if (specificInspect.value) {
    items.push({ value: "Inspect", label: t("swarm.tabs.inspect") });
  }
  return items;
});

/** Tab icons stay out of `TabItem`: they are rendered through named slots. */
const tabIcons: Record<string, Component> = {
  Config: Settings,
  Nodes: ServerIcon,
  Stacks: Boxes,
  Services: Layers,
  Tasks: ListTodo,
  Configs: FileCog,
  Secrets: KeyRound,
  Networks: Network,
  Resources: Rocket,
  Inspect: Braces,
};

const dockerViews = [
  "Nodes",
  "Stacks",
  "Services",
  "Tasks",
  "Configs",
  "Secrets",
  "Networks",
] as const;

const unreachable = computed(
  () =>
    state.value === Types.SwarmState.Unknown &&
    (dockerViews as readonly string[]).includes(view.value),
);

// Never leave the user on a tab that disappeared (Resources once empty,
// Inspect without the permission).
watch(
  tabs,
  (current) => {
    if (!current.some((tab) => tab.value === view.value)) view.value = "Config";
  },
  { immediate: true },
);
</script>

<template>
  <div class="swarm-tabs">
    <Tabs v-model:value="view" :tabs="tabs">
      <template
        v-for="(icon, value) in tabIcons"
        :key="value"
        #[`tab-icon-${value}`]=""
      >
        <component :is="icon" :size="14" />
      </template>
    </Tabs>

    <Transition name="ak-tab-fade" mode="out-in">
      <div :key="view" class="swarm-tabs__panel">
        <EmptyState
          v-if="unreachable"
          :title="t('swarm.unreachable.title')"
          :description="t('swarm.unreachable.description')"
        />

        <SwarmConfig v-else-if="view === 'Config'" :id="id" />
        <SwarmNodes v-else-if="view === 'Nodes'" :id="id" v-model:search="search" />
        <SwarmStacks v-else-if="view === 'Stacks'" :id="id" v-model:search="search" />
        <SwarmServices v-else-if="view === 'Services'" :id="id" v-model:search="search" />
        <SwarmTasks v-else-if="view === 'Tasks'" :id="id" v-model:search="search" />
        <SwarmSecretsOrConfigs
          v-else-if="view === 'Configs'"
          :id="id"
          kind="Config"
          v-model:search="search"
        />
        <SwarmSecretsOrConfigs
          v-else-if="view === 'Secrets'"
          :id="id"
          kind="Secret"
          v-model:search="search"
        />
        <SwarmNetworks v-else-if="view === 'Networks'" :swarm-id="id" v-model:search="search" />
        <SwarmHostedResources v-else-if="view === 'Resources'" :swarm-id="id" />
        <InspectRequest v-else-if="view === 'Inspect'" type="InspectSwarm" :params="{ swarm: id }" />
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.swarm-tabs {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.swarm-tabs__panel {
  min-width: 0;
}
</style>
