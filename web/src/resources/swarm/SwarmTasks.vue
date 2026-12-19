<script setup lang="ts">
/**
 * All Swarm tasks (`ListSwarmTasks`).
 *
 * Mirrors `komodo-main/ui/src/resources/swarm/docker/tasks.tsx`.
 */
import { computed } from "vue";
import { useRead } from "@/lib/hooks";
import SwarmTasksSection from "@/components/swarm/SwarmTasksSection.vue";

const props = withDefaults(
  defineProps<{
    id: string;
    search?: string;
    showSearch?: boolean;
  }>(),
  { search: "", showSearch: true },
);

const emit = defineEmits<{ "update:search": [value: string] }>();

const tasks = useRead("ListSwarmTasks", () => ({ swarm: props.id }), {
  refetchInterval: 10_000,
});

const rows = computed(() => tasks.data.value ?? []);
</script>

<template>
  <SwarmTasksSection
    :id="id"
    :tasks="rows"
    :search="search"
    :show-search="showSearch"
    @update:search="emit('update:search', $event)"
  />
</template>
