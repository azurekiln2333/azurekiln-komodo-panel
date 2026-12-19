<script setup lang="ts">
/**
 * The tasks of one Swarm service (used by the Swarm service page, the Stack
 * service page, and a Swarm-mode Deployment).
 *
 * Mirrors `komodo-main/ui/src/components/swarm/service-tasks-section.tsx`.
 */
import { computed } from "vue";
import { useRead } from "@/lib/hooks";
import SwarmTasksSection from "@/components/swarm/SwarmTasksSection.vue";

const props = withDefaults(
  defineProps<{
    id: string;
    serviceId: string | undefined;
    search?: string;
    title?: string;
    showSearch?: boolean;
  }>(),
  { search: "", title: undefined, showSearch: true },
);

const emit = defineEmits<{ "update:search": [value: string] }>();

// Polled like the other Swarm lists: a redeploy replaces the service's tasks,
// which no Swarm Update announces.
const tasks = useRead(
  "ListSwarmTasks",
  () => ({ swarm: props.id }),
  { enabled: computed(() => !!props.serviceId), refetchInterval: 10_000 },
);

const serviceTasks = computed(
  () =>
    tasks.data.value?.filter((task) => props.serviceId && task.ServiceID === props.serviceId) ?? [],
);
</script>

<template>
  <SwarmTasksSection
    :id="id"
    :tasks="serviceTasks"
    :search="search"
    :title="title"
    :show-search="showSearch"
    @update:search="emit('update:search', $event)"
  />
</template>
