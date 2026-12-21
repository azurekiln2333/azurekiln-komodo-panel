<script setup lang="ts">
/**
 * Swarm Config detail page — `/swarms/:id/swarm-config/:config`.
 *
 * Mirrors `komodo-main/ui/src/pages/swarm/config/index.tsx` and `tabs.tsx`:
 *  - Edit & Rotate (`InspectSwarmConfig` / `RotateSwarmConfig`)
 *  - Services using the config, and their Tasks
 *  - Inspect (`InspectSwarmConfig`)
 *  - Remove (`RemoveSwarmConfigs`) — disabled while the config is in use
 */
import { computed, ref } from "vue";
import { useRoute } from "vue-router";
import { Braces, FilePen, Layers, ListTodo } from "@/ui/ak-icons";
import { useRead, useSetTitle } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { PageFrame, PageGuard, StatusBadge, Tabs, type StatusTone, type TabItem } from "@/ui";
import SwarmSubPageHeader from "@/components/swarm/SwarmSubPageHeader.vue";
import SwarmServicesSection from "@/components/swarm/SwarmServicesSection.vue";
import SwarmTasksSection from "@/components/swarm/SwarmTasksSection.vue";
import InspectRequest from "@/resources/swarm/InspectRequest.vue";
import RemoveSwarmResource from "@/components/swarm/RemoveSwarmResource.vue";
import SwarmConfigEditSection from "@/pages/swarm/SwarmConfigEditSection.vue";
import { swarmInUseIntention } from "@/components/swarm/color";
import { useSwarm } from "@/resources/swarm/use-swarm";
import {
  findSwarmConfig,
  servicesForConfig,
  tasksForConfig,
} from "@/resources/swarm/swarm-lookups";

const route = useRoute();
const { t } = useI18n();

const swarmId = computed(() => String(route.params.id ?? ""));
const configParam = computed(() => String(route.params.config ?? ""));

const swarm = useSwarm(swarmId.value);

const configs = useRead("ListSwarmConfigs", () => ({ swarm: swarmId.value }));
const configItem = computed(() => findSwarmConfig(configs.data.value, configParam.value));
const inUse = computed(() => !!configItem.value?.InUse);

const services = useRead("ListSwarmServices", () => ({ swarm: swarmId.value }));
const tasks = useRead("ListSwarmTasks", () => ({ swarm: swarmId.value }));

const configServices = computed(() => servicesForConfig(services.data.value, configParam.value));
const configTasks = computed(() => tasksForConfig(tasks.data.value, configParam.value));

useSetTitle(() =>
  [swarm.value?.name, t("swarm.type.config"), configItem.value?.Name ?? t("common.unknown")]
    .filter(Boolean)
    .join(" | "),
);

const intent = computed(() => swarmInUseIntention(inUse.value));
const badgeTone = computed<StatusTone>(() =>
  inUse.value ? "running" : "error",
);
const search = ref("");
const tab = ref<"Edit" | "Services" | "Tasks" | "Inspect">("Edit");

const tabs = computed<TabItem[]>(() => [
  { value: "Edit", label: t("swarm.tabs.edit"), icon: FilePen },
  {
    value: "Services",
    label: t("swarm.tabs.services"),
    icon: Layers,
    count: configServices.value.length,
  },
  { value: "Tasks", label: t("swarm.tabs.tasks"), icon: ListTodo, count: configTasks.value.length },
  { value: "Inspect", label: t("swarm.tabs.inspect"), icon: Braces },
]);

const loadError = computed(() =>
  configs.error.value
    ? t("swarm.errors.listConfigs")
    : !configItem.value && !configs.isPending.value
      ? t("swarm.errors.configNotFound", { name: configParam.value })
      : undefined,
);
</script>

<template>
  <PageFrame>
    <PageGuard :is-pending="configs.isPending.value" :error="loadError">
      <SwarmSubPageHeader
        :entity-type="t('swarm.type.config')"
        :swarm-id="swarmId"
        :swarm-name="swarm?.name"
        :name="configItem?.Name ?? t('common.unknown')"
        :intent="intent"
        :state="inUse ? t('swarm.inUse') : t('swarm.unused')"
        :executions="true"
        :info="[
          ...(configItem?.ID ? [{ label: t('swarm.table.id'), value: configItem.ID }] : []),
        ]"
      >
        <template #executions>
          <RemoveSwarmResource
            v-if="configItem?.ID"
            :swarm-id="swarmId"
            type="Config"
            :resource-id="configItem.ID"
            :resource-name="configItem.Name"
            :disabled="inUse"
          />
        </template>

        <div class="swarm-page__badges">
          <StatusBadge
            :label="inUse ? t('swarm.inUse') : t('swarm.unused')"
            :tone="badgeTone"
          />
          <span class="ak-muted">{{ t("swarm.config.immutableNote") }}</span>
        </div>

        <Tabs v-model:value="tab" :tabs="tabs" />

        <Transition name="ak-tab-fade" mode="out-in">
          <div :key="tab" class="swarm-page__panel">
            <SwarmConfigEditSection v-if="tab === 'Edit'" :swarm="swarmId" :config="configParam" />
            <SwarmServicesSection
              v-else-if="tab === 'Services'"
              :id="swarmId"
              :services="configServices"
              v-model:search="search"
            />
            <SwarmTasksSection
              v-else-if="tab === 'Tasks'"
              :id="swarmId"
              :tasks="configTasks"
              v-model:search="search"
            />
            <InspectRequest
              v-else-if="tab === 'Inspect'"
              type="InspectSwarmConfig"
              :params="{ swarm: swarmId, config: configParam }"
            />
          </div>
        </Transition>
      </SwarmSubPageHeader>
    </PageGuard>
  </PageFrame>
</template>

<style scoped>
.swarm-page__badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 12px;
}
.swarm-page__panel {
  min-width: 0;
  margin-top: 16px;
}
.swarm-page__badges .ak-muted {
  font-size: 0.84rem;
}
</style>
