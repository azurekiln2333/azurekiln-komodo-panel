<script setup lang="ts">
/**
 * Swarm Stack detail page — `/swarms/:id/swarm-stack/:stack`.
 *
 * Mirrors `komodo-main/ui/src/pages/swarm/stack/index.tsx` and
 * `pages/swarm/stack/tabs.tsx`:
 *  - Services (`swarmStackServices`: `<stack>_<service>`, longest name wins)
 *  - Tasks (the stack's own tasks)
 *  - Logs (`GetSwarmServiceLog` / `SearchSwarmServiceLog`, via `LogSection`)
 *  - Inspect (`InspectSwarmStack`)
 *  - Remove (`RemoveSwarmStacks`)
 */
import { computed, ref } from "vue";
import { useRoute } from "vue-router";
import { Braces, Layers, ListTodo, ScrollText } from "@/ui/ak-icons";
import { useRead, useSetTitle } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { PageFrame, PageGuard, Tabs, type TabItem } from "@/ui";
import SwarmSubPageHeader from "@/components/swarm/SwarmSubPageHeader.vue";
import SwarmServicesSection from "@/components/swarm/SwarmServicesSection.vue";
import SwarmTasksSection from "@/components/swarm/SwarmTasksSection.vue";
import SwarmStackLogsSection from "@/pages/swarm/SwarmStackLogsSection.vue";
import InspectRequest from "@/resources/swarm/InspectRequest.vue";
import RemoveSwarmResource from "@/components/swarm/RemoveSwarmResource.vue";
import { swarmStateIntention } from "@/components/swarm/color";
import { useSwarm } from "@/resources/swarm/use-swarm";
import { buildSwarmStack } from "@/resources/swarm/swarm-lookups";

const route = useRoute();
const { t } = useI18n();

const swarmId = computed(() => String(route.params.id ?? ""));
const stackParam = computed(() => String(route.params.stack ?? ""));

const swarm = useSwarm(swarmId.value);

const stacks = useRead("ListSwarmStacks", () => ({ swarm: swarmId.value }));
const services = useRead("ListSwarmServices", () => ({ swarm: swarmId.value }));
const tasks = useRead("ListSwarmTasks", () => ({ swarm: swarmId.value }), {
  refetchInterval: 10_000,
});

const stack = computed(() =>
  buildSwarmStack(stackParam.value, stacks.data.value, services.data.value, tasks.data.value),
);

useSetTitle(() =>
  [swarm.value?.name, t("swarm.type.stack"), stack.value?.Name ?? t("common.unknown")]
    .filter(Boolean)
    .join(" | "),
);

const intent = computed(() => swarmStateIntention(stack.value?.State));
const search = ref("");
const tab = ref<"Services" | "Tasks" | "Log" | "Inspect">("Services");

const tabs = computed<TabItem[]>(() => [
  {
    value: "Services",
    label: t("swarm.tabs.services"),
    icon: Layers,
    count: stack.value?.Services.length ?? 0,
  },
  { value: "Tasks", label: t("swarm.tabs.tasks"), icon: ListTodo, count: stack.value?.Tasks.length ?? 0 },
  { value: "Log", label: t("swarm.tabs.log"), icon: ScrollText },
  { value: "Inspect", label: t("swarm.tabs.inspect"), icon: Braces },
]);

const serviceNames = computed(() =>
  (stack.value?.Services ?? []).map((service) => service.Name).filter((name): name is string => !!name),
);

const loadError = computed(() =>
  stacks.error.value
    ? t("swarm.errors.listStacks")
    : !stack.value && !stacks.isPending.value
      ? t("swarm.errors.stackNotFound", { name: stackParam.value })
      : undefined,
);
</script>

<template>
  <PageFrame>
    <PageGuard :is-pending="stacks.isPending.value" :error="loadError">
      <SwarmSubPageHeader
        :entity-type="t('swarm.type.stack')"
        :swarm-id="swarmId"
        :swarm-name="swarm?.name"
        :name="stack?.Name ?? t('common.unknown')"
        :intent="intent"
        :state="stack?.State"
        :status="
          stack ? t('swarm.stack.serviceCount', { count: stack.Services.length }) : undefined
        "
        :executions="true"
      >
        <template #executions>
          <RemoveSwarmResource
            v-if="stack?.Name"
            :swarm-id="swarmId"
            type="Stack"
            :resource-id="stack.Name"
            :resource-name="stack.Name"
          />
        </template>

        <Tabs v-model:value="tab" :tabs="tabs" />

        <Transition name="ak-tab-fade" mode="out-in">
          <div :key="tab" class="swarm-page__panel">
            <SwarmServicesSection
              v-if="tab === 'Services'"
              :id="swarmId"
              :services="stack?.Services ?? []"
              v-model:search="search"
            />
            <SwarmTasksSection
              v-else-if="tab === 'Tasks'"
              :id="swarmId"
              :tasks="stack?.Tasks ?? []"
              v-model:search="search"
            />
            <SwarmStackLogsSection
              v-else-if="tab === 'Log'"
              :swarm-id="swarmId"
              :service-names="serviceNames"
            />
            <InspectRequest
              v-else-if="tab === 'Inspect'"
              type="InspectSwarmStack"
              :params="{ swarm: swarmId, stack: stackParam }"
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
