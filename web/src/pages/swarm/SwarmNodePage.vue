<script setup lang="ts">
/**
 * Swarm Node detail page — `/swarms/:id/swarm-node/:node`.
 *
 * Mirrors `komodo-main/ui/src/pages/swarm/node/index.tsx`:
 *  - `ListSwarmNodes` resolves the node (ID, hostname, or short ID)
 *  - Tasks tab (`ListSwarmTasks` filtered by `NodeID`)
 *  - Inspect tab (`InspectSwarmNode`)
 *  - `UpdateSwarmNode` (role / availability / labels)
 *  - `RemoveSwarmNodes`
 */
import { computed, ref } from "vue";
import { useRoute } from "vue-router";
import { Braces, ListTodo, Pencil } from "@/ui/ak-icons";
import { useRead, useSetTitle } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { PageFrame, PageGuard, StatusBadge, Tabs, type StatusTone, type TabItem } from "@/ui";
import SwarmSubPageHeader from "@/components/swarm/SwarmSubPageHeader.vue";
import { useSwarm } from "@/resources/swarm/use-swarm";
import { swarmNodeRoleIntention, swarmNodeStateIntention } from "@/components/swarm/color";
import { intentionTone } from "@/components/swarm/tone";
import UpdateSwarmNodeModal from "@/resources/swarm/UpdateSwarmNodeModal.vue";
import RemoveSwarmResource from "@/components/swarm/RemoveSwarmResource.vue";
import SwarmTasksSection from "@/components/swarm/SwarmTasksSection.vue";
import InspectRequest from "@/resources/swarm/InspectRequest.vue";
import { findSwarmNode, tasksForNode } from "@/resources/swarm/swarm-lookups";
import { swarmNodeLabels } from "@/components/swarm/swarm-nodes";

const route = useRoute();
const { t } = useI18n();

const swarmId = computed(() => String(route.params.id ?? ""));
const nodeParam = computed(() => String(route.params.node ?? ""));

const swarm = useSwarm(swarmId.value);
const nodes = useRead("ListSwarmNodes", () => ({ swarm: swarmId.value }));

const node = computed(() => findSwarmNode(nodes.data.value, nodeParam.value));

const tasks = useRead("ListSwarmTasks", () => ({ swarm: swarmId.value }));
const nodeTasks = computed(() => tasksForNode(tasks.data.value, node.value?.ID));

const search = ref("");
const tab = ref<"Tasks" | "Inspect">("Tasks");

useSetTitle(() =>
  [swarm.value?.name, t("swarm.type.node"), node.value?.Hostname ?? t("common.unknown")]
    .filter(Boolean)
    .join(" | "),
);

const intent = computed(() => swarmNodeStateIntention(node.value?.State));
const stateTone = computed<StatusTone>(() =>
  intentionTone(swarmNodeStateIntention(node.value?.State)),
);
const roleTone = computed<StatusTone>(() =>
  intentionTone(swarmNodeRoleIntention(node.value?.Role)),
);

const tabs = computed<TabItem[]>(() => [
  { value: "Tasks", label: t("swarm.tabs.tasks"), icon: ListTodo, count: nodeTasks.value.length },
  { value: "Inspect", label: t("swarm.tabs.inspect"), icon: Braces },
]);

const loadError = computed(() =>
  nodes.error.value
    ? t("swarm.errors.listNodes")
    : !node.value && !nodes.isPending.value
      ? t("swarm.errors.nodeNotFound", { id: nodeParam.value })
      : undefined,
);
</script>

<template>
  <PageFrame>
    <PageGuard :is-pending="nodes.isPending.value" :error="loadError">
      <SwarmSubPageHeader
        :entity-type="t('swarm.type.node')"
        :swarm-id="swarmId"
        :swarm-name="swarm?.name"
        :name="node?.Hostname ?? t('common.unknown')"
        :intent="intent"
        :state="node?.State"
        :status="node?.Role"
        :executions="true"
        :info="[
          { label: t('swarm.table.role'), value: node?.Role },
          { label: t('swarm.table.availability'), value: node?.Availability },
          { label: t('swarm.table.id'), value: node?.ID },
        ]"
      >
        <template #executions>
          <UpdateSwarmNodeModal
            v-if="node?.ID"
            :swarm="swarmId"
            :nodes="[node.ID]"
            :labels="swarmNodeLabels(nodes.data.value ?? [], [node.ID])"
          >
            <Pencil :size="15" />
            {{ t("swarm.nodes.updateButton", { count: 1 }) }}
          </UpdateSwarmNodeModal>
          <RemoveSwarmResource
            v-if="node?.ID"
            :swarm-id="swarmId"
            type="Node"
            :resource-id="node.ID"
            :resource-name="node.Hostname"
          />
        </template>

        <div class="swarm-node__badges">
          <StatusBadge :label="node?.State ?? t('common.unknown')" :tone="stateTone" />
          <StatusBadge :label="node?.Role ?? t('common.unknown')" :tone="roleTone" />
        </div>

        <Tabs v-model:value="tab" :tabs="tabs" />

        <Transition name="ak-tab-fade" mode="out-in">
          <div :key="tab" class="swarm-node__panel">
            <SwarmTasksSection
              v-if="tab === 'Tasks'"
              :id="swarmId"
              :tasks="nodeTasks"
              v-model:search="search"
              :title="t('swarm.tabs.nodeTasks')"
            />
            <InspectRequest
              v-else-if="tab === 'Inspect'"
              type="InspectSwarmNode"
              :params="{ swarm: swarmId, node: nodeParam }"
            />
          </div>
        </Transition>
      </SwarmSubPageHeader>
    </PageGuard>
  </PageFrame>
</template>

<style scoped>
.swarm-node__badges {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.swarm-node__panel {
  min-width: 0;
}
</style>
