<script setup lang="ts">
/**
 * The Server's Stats tab.
 *
 * Everything here hangs off `GetSystemStats` (10 s poll, only while the
 * Server answers) plus `GetSystemInformation` / `GetPeripheryInformation`
 * for the identity cards. The historical section is a separate `useRead`
 * keyed by the chosen granularity, so changing the granularity refetches
 * just that chart set.
 */
import { computed } from "vue";
import { useRead } from "@/lib/hooks";
import { useIsServerAvailable, useServerStats } from "../hooks";
import ServerSystemInfo from "./ServerSystemInfo.vue";
import ServerCurrentStats from "./ServerCurrentStats.vue";
import ServerHistoricalStats from "./ServerHistoricalStats.vue";
import ServerDisks from "./ServerDisks.vue";
import ServerProcesses from "./ServerProcesses.vue";
import ServerContainerStats from "./ServerContainerStats.vue";

const props = defineProps<{ id: string }>();

const available = useIsServerAvailable(() => props.id);
const stats = useServerStats(() => props.id);

const systemInfo = useRead(
  "GetSystemInformation",
  () => ({ server: props.id }),
  { enabled: () => available.value },
).data;

const periphery = useRead(
  "GetPeripheryInformation",
  () => ({ server: props.id }),
  { enabled: () => available.value },
).data;

const canViewProcesses = computed(
  () => !!systemInfo.value && !!periphery.value,
);
</script>

<template>
  <div class="server-stats">
    <ServerSystemInfo
      :info="systemInfo"
      :periphery="periphery"
      :stats="stats"
    />

    <ServerCurrentStats :id="id" :stats="stats" />

    <ServerHistoricalStats :id="id" />

    <ServerContainerStats :id="id" :enabled="available" />

    <ServerDisks :stats="stats" />

    <ServerProcesses :id="id" :enabled="canViewProcesses" />
  </div>
</template>

<style scoped>
.server-stats {
  display: grid;
  gap: 18px;
  min-width: 0;
}
</style>
