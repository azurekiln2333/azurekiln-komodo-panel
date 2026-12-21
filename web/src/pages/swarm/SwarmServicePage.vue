<script setup lang="ts">
/**
 * Swarm Service detail page — `/swarms/:id/swarm-service/:service`.
 *
 * Mirrors `komodo-main/ui/src/pages/swarm/service/index.tsx`:
 *  - Tasks (`ListSwarmTasks` filtered by `ServiceID`)
 *  - Log (`SwarmServiceLogSection` → `GetSwarmServiceLog` /
 *    `SearchSwarmServiceLog` with tail, timestamps, stderr and live poll)
 *  - Inspect (`InspectSwarmService`)
 *  - Remove (`RemoveSwarmServices`)
 *  - Attached configs / secrets links in the header info
 */
import { computed, ref } from "vue";
import { useRoute } from "vue-router";
import { Braces, ListTodo, ScrollText } from "@/ui/ak-icons";
import { useRead, useSetTitle } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { PageFrame, PageGuard, Tabs, type TabItem } from "@/ui";
import SwarmSubPageHeader from "@/components/swarm/SwarmSubPageHeader.vue";
import SwarmServiceTasksSection from "@/components/swarm/SwarmServiceTasksSection.vue";
import SwarmServiceLogSection from "@/components/swarm/SwarmServiceLogSection.vue";
import InspectRequest from "@/resources/swarm/InspectRequest.vue";
import RemoveSwarmResource from "@/components/swarm/RemoveSwarmResource.vue";
import { swarmStateIntention } from "@/components/swarm/color";
import { useSwarm } from "@/resources/swarm/use-swarm";
import { findSwarmService, tasksForService } from "@/resources/swarm/swarm-lookups";

const route = useRoute();
const { t } = useI18n();

const swarmId = computed(() => String(route.params.id ?? ""));
const serviceParam = computed(() => String(route.params.service ?? ""));

const swarm = useSwarm(swarmId.value);

const services = useRead("ListSwarmServices", () => ({ swarm: swarmId.value }));
const service = computed(() => findSwarmService(services.data.value, serviceParam.value));

const tasks = useRead("ListSwarmTasks", () => ({ swarm: swarmId.value }));
const serviceTasks = computed(() => tasksForService(tasks.data.value, service.value?.ID));

useSetTitle(() =>
  [
    swarm.value?.name,
    t("swarm.type.service"),
    service.value?.Name ?? service.value?.ID ?? t("common.unknown"),
  ]
    .filter(Boolean)
    .join(" | "),
);

const intent = computed(() => swarmStateIntention(service.value?.State));
const search = ref("");
const tab = ref<"Tasks" | "Log" | "Inspect">("Tasks");

const tabs = computed<TabItem[]>(() => [
  {
    value: "Tasks",
    label: t("swarm.tabs.tasks"),
    icon: ListTodo,
    count: serviceTasks.value.length,
  },
  { value: "Log", label: t("swarm.tabs.log"), icon: ScrollText },
  { value: "Inspect", label: t("swarm.tabs.inspect"), icon: Braces },
]);

/** The name the log APIs accept (service name, falling back to the param). */
const logService = computed(() => service.value?.Name ?? serviceParam.value);

/** Related Swarm resources shown as chips. */
const infoChips = computed(() => {
  const current = service.value;
  const chips: Array<{ label?: string; value?: string }> = [];
  if (current?.Image) chips.push({ label: t("resources.deployment.image"), value: current.Image });
  if (current?.Configs?.length) {
    chips.push({ label: t("swarm.type.config"), value: current.Configs.join(", ") });
  }
  if (current?.Secrets?.length) {
    chips.push({ label: t("swarm.type.secret"), value: current.Secrets.join(", ") });
  }
  return chips;
});

const loadError = computed(() =>
  services.error.value
    ? t("swarm.errors.listServices")
    : !service.value && !services.isPending.value
      ? t("swarm.errors.serviceNotFound", { name: serviceParam.value })
      : undefined,
);
</script>

<template>
  <PageFrame>
    <PageGuard :is-pending="services.isPending.value" :error="loadError">
      <SwarmSubPageHeader
        :entity-type="t('swarm.type.service')"
        :swarm-id="swarmId"
        :swarm-name="swarm?.name"
        :name="service?.Name ?? service?.ID ?? t('common.unknown')"
        :intent="intent"
        :state="service?.State"
        :status="t('swarm.service.taskCount', { count: serviceTasks.length })"
        :executions="true"
        :info="infoChips"
      >
        <template #executions>
          <RemoveSwarmResource
            v-if="service?.Name"
            :swarm-id="swarmId"
            type="Service"
            :resource-id="service.Name"
            :resource-name="service.Name"
          />
        </template>

        <Tabs v-model:value="tab" :tabs="tabs" />

        <Transition name="ak-tab-fade" mode="out-in">
          <div :key="tab" class="swarm-page__panel">
            <SwarmServiceTasksSection
              v-if="tab === 'Tasks'"
              :id="swarmId"
              :service-id="service?.ID"
              v-model:search="search"
            />
            <SwarmServiceLogSection
              v-else-if="tab === 'Log'"
              :swarm-id="swarmId"
              :service="logService"
            />
            <InspectRequest
              v-else-if="tab === 'Inspect'"
              type="InspectSwarmService"
              :params="{ swarm: swarmId, service: logService }"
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
