<script setup lang="ts">
/**
 * Swarm Task detail page — `/swarms/:id/swarm-task/:task`.
 *
 * Mirrors `komodo-main/ui/src/pages/swarm/task/index.tsx`:
 *  - Log (`GetSwarmServiceLog` / `SearchSwarmServiceLog` for the task)
 *  - Inspect (`InspectSwarmTask`)
 *  - Header info: node, service, and attached configs / secrets
 */
import { computed, ref } from "vue";
import { useRoute } from "vue-router";
import { Braces, ScrollText } from "@/ui/ak-icons";
import { useRead, useSetTitle } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { PageFrame, PageGuard, Tabs, type TabItem } from "@/ui";
import SwarmSubPageHeader from "@/components/swarm/SwarmSubPageHeader.vue";
import LogSection from "@/components/common/LogSection.vue";
import InspectRequest from "@/resources/swarm/InspectRequest.vue";
import { swarmTaskStateIntention } from "@/components/swarm/color";
import { useSwarm } from "@/resources/swarm/use-swarm";
import { findSwarmTask } from "@/resources/swarm/swarm-lookups";

const route = useRoute();
const { t } = useI18n();

const swarmId = computed(() => String(route.params.id ?? ""));
const taskParam = computed(() => String(route.params.task ?? ""));

const swarm = useSwarm(swarmId.value);

const tasks = useRead("ListSwarmTasks", () => ({ swarm: swarmId.value }));
const task = computed(() => findSwarmTask(tasks.data.value, taskParam.value));

const nodes = useRead("ListSwarmNodes", () => ({ swarm: swarmId.value }));
const services = useRead("ListSwarmServices", () => ({ swarm: swarmId.value }));

const node = computed(() =>
  (nodes.data.value ?? []).find((item) => item.ID === task.value?.NodeID),
);
const service = computed(() =>
  (services.data.value ?? []).find((item) => item.ID === task.value?.ServiceID),
);

useSetTitle(() =>
  [swarm.value?.name, t("swarm.type.task"), task.value?.ID ?? t("common.unknown")]
    .filter(Boolean)
    .join(" | "),
);

const intent = computed(() =>
  swarmTaskStateIntention(task.value?.State, task.value?.DesiredState),
);

const tab = ref<"Log" | "Inspect">("Log");

const tabs = computed<TabItem[]>(() => [
  { value: "Log", label: t("swarm.tabs.log"), icon: ScrollText },
  { value: "Inspect", label: t("swarm.tabs.inspect"), icon: Braces },
]);

/** Docker logs a task through its service, so the service name is the target. */
const logService = computed(() => service.value?.Name ?? "");

const infoChips = computed(() => {
  const current = task.value;
  const chips: Array<{ label?: string; value?: string }> = [];
  if (node.value?.Hostname) {
    chips.push({ label: t("swarm.table.node"), value: node.value.Hostname });
  }
  if (service.value?.Name) {
    chips.push({ label: t("swarm.table.service"), value: service.value.Name });
  }
  if (current?.DesiredState) {
    chips.push({ label: t("swarm.table.desiredState"), value: current.DesiredState });
  }
  if (current?.Configs?.length) {
    chips.push({ label: t("swarm.type.config"), value: current.Configs.join(", ") });
  }
  if (current?.Secrets?.length) {
    chips.push({ label: t("swarm.type.secret"), value: current.Secrets.join(", ") });
  }
  return chips;
});

const loadError = computed(() =>
  tasks.error.value
    ? t("swarm.errors.listTasks")
    : !task.value && !tasks.isPending.value
      ? t("swarm.errors.taskNotFound", { id: taskParam.value })
      : undefined,
);
</script>

<template>
  <PageFrame>
    <PageGuard :is-pending="tasks.isPending.value" :error="loadError">
      <SwarmSubPageHeader
        :entity-type="t('swarm.type.task')"
        :swarm-id="swarmId"
        :swarm-name="swarm?.name"
        :name="service?.Name ?? task?.ID ?? t('common.unknown')"
        :intent="intent"
        :state="task?.State"
        :status="task?.DesiredState ? t('swarm.task.desiredState', { state: task.DesiredState }) : undefined"
        :info="infoChips"
      >
        <Tabs v-model:value="tab" :tabs="tabs" />

        <Transition name="ak-tab-fade" mode="out-in">
          <div :key="tab" class="swarm-page__panel">
            <LogSection
              v-if="tab === 'Log'"
              :target="{ type: 'SwarmService', swarmId, service: logService }"
              :disabled="!logService"
            />
            <InspectRequest
              v-else-if="tab === 'Inspect'"
              type="InspectSwarmTask"
              :params="{ swarm: swarmId, task: taskParam }"
            />
          </div>
        </Transition>
      </SwarmSubPageHeader>
    </PageGuard>
  </PageFrame>
</template>

<style scoped>
.swarm-page__panel {
  min-width: 0;
  margin-top: 16px;
}
</style>
