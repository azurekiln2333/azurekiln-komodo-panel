<script setup lang="ts">
/**
 * The tasks of a Swarm Stack (from the stack's own task list).
 *
 * Mirrors the `Tasks` tab of `komodo-main/ui/src/pages/swarm/stack/tabs.tsx`.
 */
import type { SwarmTaskListItem } from "@/api/komodo-client/types";
import SwarmTasksSection from "@/components/swarm/SwarmTasksSection.vue";

withDefaults(
  defineProps<{
    id: string;
    tasks: SwarmTaskListItem[];
    search?: string;
    showSearch?: boolean;
  }>(),
  { search: "", showSearch: true },
);

const emit = defineEmits<{ "update:search": [value: string] }>();
</script>

<template>
  <SwarmTasksSection
    :id="id"
    :tasks="tasks"
    :search="search"
    :show-search="showSearch"
    @update:search="emit('update:search', $event)"
  />
</template>
