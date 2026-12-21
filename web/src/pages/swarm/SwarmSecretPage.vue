<script setup lang="ts">
/**
 * Swarm Secret detail page — `/swarms/:id/swarm-secret/:secret`.
 *
 * Mirrors `komodo-main/ui/src/pages/swarm/secret/index.tsx` and `tabs.tsx`:
 *  - Edit & Rotate (`RotateSwarmSecret`) — the current value is never readable
 *  - Services using the secret, and their Tasks
 *  - Inspect (`InspectSwarmSecret`)
 *  - Remove (`RemoveSwarmSecrets`) — disabled while the secret is in use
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
import SwarmSecretEditSection from "@/pages/swarm/SwarmSecretEditSection.vue";
import { swarmInUseIntention } from "@/components/swarm/color";
import { useSwarm } from "@/resources/swarm/use-swarm";
import {
  findSwarmSecret,
  servicesForSecret,
  tasksForSecret,
} from "@/resources/swarm/swarm-lookups";

const route = useRoute();
const { t } = useI18n();

const swarmId = computed(() => String(route.params.id ?? ""));
const secretParam = computed(() => String(route.params.secret ?? ""));

const swarm = useSwarm(swarmId.value);

const secrets = useRead("ListSwarmSecrets", () => ({ swarm: swarmId.value }));
const secretItem = computed(() => findSwarmSecret(secrets.data.value, secretParam.value));
const inUse = computed(() => !!secretItem.value?.InUse);

const services = useRead("ListSwarmServices", () => ({ swarm: swarmId.value }));
const tasks = useRead("ListSwarmTasks", () => ({ swarm: swarmId.value }));

const secretServices = computed(() => servicesForSecret(services.data.value, secretParam.value));
const secretTasks = computed(() => tasksForSecret(tasks.data.value, secretParam.value));

useSetTitle(() =>
  [swarm.value?.name, t("swarm.type.secret"), secretItem.value?.Name ?? t("common.unknown")]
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
  { value: "Edit", label: t("swarm.tabs.rotate"), icon: FilePen },
  {
    value: "Services",
    label: t("swarm.tabs.services"),
    icon: Layers,
    count: secretServices.value.length,
  },
  { value: "Tasks", label: t("swarm.tabs.tasks"), icon: ListTodo, count: secretTasks.value.length },
  { value: "Inspect", label: t("swarm.tabs.inspect"), icon: Braces },
]);

const infoChips = computed(() => {
  const current = secretItem.value;
  const chips: Array<{ label?: string; value?: string }> = [];
  if (current?.ID) chips.push({ label: t("swarm.table.id"), value: current.ID });
  if (current?.Driver) chips.push({ label: t("swarm.table.driver"), value: current.Driver });
  if (current?.Templating) {
    chips.push({ label: t("swarm.table.templating"), value: current.Templating });
  }
  return chips;
});

const loadError = computed(() =>
  secrets.error.value
    ? t("swarm.errors.listSecrets")
    : !secretItem.value && !secrets.isPending.value
      ? t("swarm.errors.secretNotFound", { name: secretParam.value })
      : undefined,
);
</script>

<template>
  <PageFrame>
    <PageGuard :is-pending="secrets.isPending.value" :error="loadError">
      <SwarmSubPageHeader
        :entity-type="t('swarm.type.secret')"
        :swarm-id="swarmId"
        :swarm-name="swarm?.name"
        :name="secretItem?.Name ?? t('common.unknown')"
        :intent="intent"
        :state="inUse ? t('swarm.inUse') : t('swarm.unused')"
        :executions="true"
        :info="infoChips"
      >
        <template #executions>
          <RemoveSwarmResource
            v-if="secretItem?.ID"
            :swarm-id="swarmId"
            type="Secret"
            :resource-id="secretItem.ID"
            :resource-name="secretItem.Name"
            :disabled="inUse"
          />
        </template>

        <div class="swarm-page__badges">
          <StatusBadge
            :label="inUse ? t('swarm.inUse') : t('swarm.unused')"
            :tone="badgeTone"
          />
          <span class="ak-muted">{{ t("swarm.secret.immutableNote") }}</span>
        </div>

        <Tabs v-model:value="tab" :tabs="tabs" />

        <Transition name="ak-tab-fade" mode="out-in">
          <div :key="tab" class="swarm-page__panel">
            <SwarmSecretEditSection v-if="tab === 'Edit'" :swarm="swarmId" :secret="secretParam" />
            <SwarmServicesSection
              v-else-if="tab === 'Services'"
              :id="swarmId"
              :services="secretServices"
              v-model:search="search"
            />
            <SwarmTasksSection
              v-else-if="tab === 'Tasks'"
              :id="swarmId"
              :tasks="secretTasks"
              v-model:search="search"
            />
            <InspectRequest
              v-else-if="tab === 'Inspect'"
              type="InspectSwarmSecret"
              :params="{ swarm: swarmId, secret: secretParam }"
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
