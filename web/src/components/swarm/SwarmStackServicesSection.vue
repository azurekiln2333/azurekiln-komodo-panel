<script setup lang="ts">
/**
 * The services of a Swarm Stack.
 *
 * Mirrors the `Services` tab of `komodo-main/ui/src/pages/swarm/stack/tabs.tsx`.
 * Docker names a stack's services `<stack>_<service>`, and a service matching
 * several stacks (eg. `app` and `app_v2`) belongs to the longest stack name.
 */
import { computed } from "vue";
import type { SwarmServiceListItem } from "@/api/komodo-client/types";
import { useRead } from "@/lib/hooks";
import SwarmServicesSection from "@/components/swarm/SwarmServicesSection.vue";
import { swarmStackServices } from "@/resources/swarm/stack-services";

const props = withDefaults(
  defineProps<{
    swarmId: string;
    stackName: string;
    /** Optional pre-computed stack services (e.g. from the Swarm Stack detail page). */
    services?: SwarmServiceListItem[];
    search?: string;
    showSearch?: boolean;
  }>(),
  { services: undefined, search: "", showSearch: true },
);

const emit = defineEmits<{ "update:search": [value: string] }>();

const needFetch = computed(() => props.services === undefined);

const stacks = useRead("ListSwarmStacks", () => ({ swarm: props.swarmId }), {
  enabled: needFetch,
});
const servicesList = useRead("ListSwarmServices", () => ({ swarm: props.swarmId }), {
  enabled: needFetch,
});

const resolved = computed<SwarmServiceListItem[]>(
  () =>
    props.services ??
    swarmStackServices(props.stackName, stacks.data.value ?? [], servicesList.data.value ?? []),
);
</script>

<template>
  <SwarmServicesSection
    :id="swarmId"
    :services="resolved"
    :search="search"
    :show-search="showSearch"
    @update:search="emit('update:search', $event)"
  />
</template>
