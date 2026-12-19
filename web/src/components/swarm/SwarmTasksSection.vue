<script setup lang="ts">
/**
 * A table of Swarm tasks, resolving each task's node and service names.
 *
 * Mirrors `komodo-main/ui/src/components/swarm/tasks-section.tsx`.
 */
import { computed } from "vue";
import { ListTodo } from "lucide-vue-next";
import type { SwarmTaskListItem } from "@/api/komodo-client/types";
import { useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { StatusBadge } from "@/ui";
import SwarmResourceLink from "@/components/swarm/SwarmResourceLink.vue";
import SwarmTableSection from "@/components/swarm/SwarmTableSection.vue";
import { swarmTaskStateIntention } from "@/components/swarm/color";
import { intentionTone } from "@/components/swarm/tone";
import { fmtDateTime } from "@/lib/formatting";
import type { SwarmTableColumn } from "@/components/swarm/SwarmTable.vue";

interface TaskRow extends SwarmTaskListItem {
  nodeHost?: string;
  nodeId?: string;
  serviceName?: string;
  serviceId?: string;
}

const props = withDefaults(
  defineProps<{
    id: string;
    tasks: SwarmTaskListItem[];
    title?: string;
    search?: string;
    showSearch?: boolean;
  }>(),
  { title: undefined, search: "", showSearch: true },
);

const emit = defineEmits<{ "update:search": [value: string] }>();

const { t } = useI18n();

const nodes = useRead("ListSwarmNodes", () => ({ swarm: props.id }), {
  refetchInterval: 10_000,
});
const servicesList = useRead("ListSwarmServices", () => ({ swarm: props.id }), {
  refetchInterval: 10_000,
});

const rows = computed<TaskRow[]>(() =>
  props.tasks.map((task) => {
    const node = nodes.data.value?.find((n) => n.ID === task.NodeID);
    const service = servicesList.data.value?.find((s) => s.ID === task.ServiceID);
    return {
      ...task,
      nodeHost: node?.Hostname,
      nodeId: node?.ID,
      serviceName: service?.Name,
      serviceId: service?.ID,
    };
  }),
);

const filtered = computed<TaskRow[]>(() => {
  const terms = props.search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return rows.value;
  return rows.value.filter((row) => {
    const haystack = [row.ID, row.nodeHost, row.serviceName, row.State, row.DesiredState]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
});

const columns = computed<SwarmTableColumn<TaskRow>[]>(() => [
  { key: "ID", header: t("swarm.table.id"), sortable: true, sortValue: (row) => row.ID ?? "" },
  { key: "Node", header: t("swarm.table.node"), sortable: true, sortValue: (row) => row.nodeHost ?? "" },
  {
    key: "Service",
    header: t("swarm.table.service"),
    sortable: true,
    sortValue: (row) => row.serviceName ?? "",
  },
  { key: "State", header: t("swarm.table.state"), sortable: true, sortValue: (row) => row.State ?? "" },
  {
    key: "DesiredState",
    header: t("swarm.table.desiredState"),
    sortable: true,
    sortValue: (row) => row.DesiredState ?? "",
  },
  {
    key: "UpdatedAt",
    header: t("common.updated"),
    sortable: true,
    sortValue: (row) => row.UpdatedAt ?? "",
  },
]);

const taskKey = (row: TaskRow) => row.ID ?? "";
</script>

<template>
  <SwarmTableSection
    :title="title ?? t('swarm.tabs.tasks')"
    :count="tasks.length"
    :columns="columns"
    :rows="filtered"
    :row-key="taskKey"
    :search="search"
    :show-search="showSearch"
    :empty-text="t('swarm.noTasks')"
    @update:search="emit('update:search', $event)"
  >
    <template #icon><ListTodo :size="16" /></template>

    <template #cell-ID="{ row }">
      <SwarmResourceLink type="Task" :swarm-id="id" :resource-id="row.ID" :name="row.ID" />
    </template>
    <template #cell-Node="{ row }">
      <SwarmResourceLink type="Node" :swarm-id="id" :resource-id="row.nodeId" :name="row.nodeHost" />
    </template>
    <template #cell-Service="{ row }">
      <SwarmResourceLink
        type="Service"
        :swarm-id="id"
        :resource-id="row.serviceId"
        :name="row.serviceName"
      />
    </template>
    <template #cell-State="{ row }">
      <StatusBadge
        :label="row.State ?? t('common.unknown')"
        :tone="intentionTone(swarmTaskStateIntention(row.State, row.DesiredState))"
      />
    </template>
    <template #cell-DesiredState="{ row }">
      <StatusBadge
        :label="row.DesiredState ?? t('common.unknown')"
        :tone="intentionTone(swarmTaskStateIntention(row.State, row.DesiredState))"
      />
    </template>
    <template #cell-UpdatedAt="{ row }">{{ fmtDateTime(row.UpdatedAt) }}</template>
  </SwarmTableSection>
</template>
