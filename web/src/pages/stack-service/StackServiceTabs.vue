<script setup lang="ts">
/**
 * The tabs of one Stack service (`/stacks/:id/service/:service`):
 *
 *  - Log       — `GetStackLog` / `SearchStackLog` scoped to this service
 *  - Inspect   — `InspectStackContainer` (or `InspectStackSwarmService`)
 *  - Terminals — the Stack service terminal (`TerminalSection`)
 *
 * Mirrors `komodo-main/ui/src/pages/stack-service/tabs.tsx`.
 */
import { computed, ref, watch } from "vue";
import { useI18n } from "@/i18n";
import { usePermissions } from "@/lib/hooks";
import { Tabs, type TabItem } from "@/ui";
import StackServiceInspect from "./StackServiceInspect.vue";
import LogSection from "@/components/common/LogSection.vue";
import TerminalSection from "@/components/terminal/TerminalSection.vue";

type ServiceTab = "Log" | "Inspect" | "Terminals";

const props = withDefaults(
  defineProps<{
    stackId: string;
    service: string;
    /** The Stack's Swarm id, empty for a Compose Stack. */
    swarmId?: string;
    /** Whether the service has a container (or Swarm service) on the host. */
    hasRuntime?: boolean;
    /** The container's state, for the terminal guard. */
    containerState?: string;
    /** The container is a Swarm service: inspect through the Swarm route. */
    swarm?: boolean;
  }>(),
  {
    swarmId: "",
    hasRuntime: false,
    containerState: undefined,
    swarm: false,
  },
);

const { t } = useI18n();

const perms = usePermissions({ type: "Stack", id: props.stackId });

const view = ref<ServiceTab>("Log");

const down = computed(() => !props.hasRuntime);

const logDisabled = computed(
  () => down.value || (!perms.value.specificLogs && !perms.value.canRead),
);
const inspectDisabled = computed(
  () => down.value || (!perms.value.specificInspect && !perms.value.canRead),
);
const terminalDisabled = computed(
  () =>
    !perms.value.specificTerminal ||
    props.swarm ||
    props.containerState !== "running",
);

const showTerminals = computed(() => !props.swarm);

const tabs = computed<TabItem[]>(() => {
  const list: TabItem[] = [
    {
      value: "Log",
      label: t("resources.tabLogs"),
      disabled: logDisabled.value,
      hint: logDisabled.value ? t("stacks.service.logDisabledHint") : undefined,
    },
    {
      value: "Inspect",
      label: t("resources.tabInspect"),
      disabled: inspectDisabled.value,
      hint: inspectDisabled.value ? t("stacks.service.inspectDisabledHint") : undefined,
    },
  ];
  if (showTerminals.value) {
    list.push({
      value: "Terminals",
      label: t("resources.tabTerminal"),
      disabled: terminalDisabled.value,
      hint: terminalDisabled.value ? t("stacks.service.terminalDisabledHint") : undefined,
    });
  }
  return list;
});

/** Fall back to Log when the current tab does not apply. */
watch(
  tabs,
  (list) => {
    if (!list.some((tab) => tab.value === view.value && !tab.disabled)) {
      view.value = "Log";
    }
  },
  { immediate: true },
);

const logTarget = computed(() => ({
  type: "Stack" as const,
  stackId: props.stackId,
  services: [props.service],
}));

const terminalTarget = computed(() => ({
  type: "Stack" as const,
  params: { stack: props.stackId, service: props.service },
}));
</script>

<template>
  <div class="stack-service-tabs">
    <Tabs v-model:value="view" :tabs="tabs" :aria-label="t('stacks.service.tabsAriaLabel')">
      <template #panel-Log>
        <LogSection
          :target="logTarget"
          :disabled="logDisabled"
          :disabled-text="t('stacks.service.logUnavailable')"
        />
      </template>
      <template #panel-Inspect>
        <StackServiceInspect
          :stack-id="props.stackId"
          :service="props.service"
          :swarm="props.swarm"
          :unavailable="down"
        />
      </template>
      <template #panel-Terminals>
        <TerminalSection :target="terminalTarget" :services="[props.service]" />
      </template>
    </Tabs>
  </div>
</template>

<style scoped>
.stack-service-tabs {
  min-width: 0;
}
</style>
