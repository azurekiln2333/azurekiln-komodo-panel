<script setup lang="ts">
/**
 * The Server page's tab strip: Config / Stats / Docker / Resources /
 * Terminals / Alerts / Updates.
 *
 * Mirrors `komodo-main/ui/src/resources/server/tabs.tsx`, extended with the
 * Alerts and Updates tabs every resource page has in this panel. Tabs are
 * disabled rather than hidden while their precondition isn't met (Docker
 * needs a reachable Server, Terminals needs both the permission and a
 * Periphery that accepts them, Resources needs at least one hosted
 * resource), and a `watch` falls back to Config if the active tab
 * disappears, so a remembered view can never strand the page.
 *
 * Panels mount one at a time through `Tabs`' `panel-<value>` slots, which
 * crossfade with the shared `tab-fade` transition.
 */
import { computed, ref, watch } from "vue";
import { Types } from "@/api/komodo-client";
import { usePermissions, useRead } from "@/lib/hooks";
import { serverVersionMismatch } from "@/lib/server-version";
import { useI18n } from "@/i18n";
import { Tabs, type TabItem } from "@/ui";
import ServerConfig from "./ServerConfig.vue";
import ServerStats from "./ServerStats.vue";
import ServerDocker from "./ServerDocker.vue";
import ServerResources from "./ServerResources.vue";
import ServerTerminals from "./ServerTerminals.vue";
import ServerAlerts from "./ServerAlerts.vue";
import ServerUpdates from "./ServerUpdates.vue";
import { useContainerTerminalsDisabled, useServer } from "../hooks";
import { tr } from "../labels";

export type ServerTab =
  | "Config"
  | "Stats"
  | "Docker"
  | "Resources"
  | "Terminals"
  | "Alerts"
  | "Updates";

const props = defineProps<{ id: string }>();

const { t } = useI18n();

const server = useServer(() => props.id);
const info = computed(() => server.value?.info);

const coreVersion = useRead("GetVersion", {}).data;

const mismatch = computed(() =>
  serverVersionMismatch(coreVersion.value?.version, info.value?.version),
);

const reachable = computed(() => info.value?.state === Types.ServerState.Ok);

const permissions = usePermissions({ type: "Server", id: props.id });
const terminalPermission = computed(() => permissions.value.specificTerminal);
const terminalsDisabled = useContainerTerminalsDisabled(() => props.id);

const terminalBlocked = computed(
  () => !terminalPermission.value || terminalsDisabled.value,
);

/**
 * One row per list, so an empty Resources tab can disable itself.
 * Known once all three answer: until then the tab stays usable.
 */
const stacks = useRead(
  "ListStacks",
  () => ({ query: { specific: { server_ids: [props.id] } }, limit: 1 }),
);
const deployments = useRead(
  "ListDeployments",
  () => ({ query: { specific: { server_ids: [props.id] } }, limit: 1 }),
);
const repos = useRead(
  "ListRepos",
  () => ({ query: { specific: { server_ids: [props.id] } }, limit: 1 }),
);

const noResources = computed(
  () =>
    !!stacks.data.value &&
    !!deployments.data.value &&
    !!repos.data.value &&
    !stacks.data.value.length &&
    !deployments.data.value.length &&
    !repos.data.value.length,
);

const tabs = computed<TabItem[]>(() => [
  { value: "Config", label: t("resources.tabConfig") },
  { value: "Stats", label: t("resources.tabStats") },
  {
    value: "Docker",
    label: t("docker.title"),
    disabled: !reachable.value,
    hint: tr("docker.stateNotOk"),
  },
  {
    value: "Resources",
    label: t("nav.resources"),
    disabled: noResources.value,
    hint: t("resources.empty"),
  },
  {
    value: "Terminals",
    label: t("nav.terminals"),
    disabled: terminalBlocked.value,
    hint: t("terminals.notSupported"),
  },
  { value: "Alerts", label: t("resources.tabAlerts") },
  { value: "Updates", label: t("resources.tabUpdates") },
]);

const view = ref<ServerTab>("Config");

/** Never strand the page on a tab that just became unavailable. */
watch(tabs, (list) => {
  const active = list.find((tab) => tab.value === view.value);
  if (active && !active.disabled) return;
  if (view.value !== "Config") view.value = "Config";
});

void mismatch;
</script>

<template>
  <Tabs v-model:value="view" :tabs="tabs" :aria-label="t('resources.tabConfig')">
    <template #panel-Config>
      <ServerConfig :id="id" />
    </template>

    <template #panel-Stats>
      <ServerStats :id="id" />
    </template>

    <template #panel-Docker>
      <ServerDocker :id="id" />
    </template>

    <template #panel-Resources>
      <ServerResources :id="id" />
    </template>

    <template #panel-Terminals>
      <ServerTerminals :id="id" />
    </template>

    <template #panel-Alerts>
      <ServerAlerts :id="id" />
    </template>

    <template #panel-Updates>
      <ServerUpdates :id="id" />
    </template>
  </Tabs>
</template>
