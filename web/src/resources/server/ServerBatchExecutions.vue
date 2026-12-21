<script setup lang="ts">
/**
 * The Server executions bar: start / restart / pause / unpause / stop every
 * container on the Server at once.
 *
 * Each button hides itself when it would be a no-op (nothing stopped to
 * start, nothing paused to unpause, ...), and reads
 * `GetServerActionState` so a batch already running on that Server keeps the
 * button disabled and spinning instead of queueing a second one.
 */
import { computed } from "vue";
import { useRead } from "@/lib/hooks";
import {
  StartAllContainers,
  RestartAllContainers,
  PauseAllContainers,
  UnpauseAllContainers,
  StopAllContainers,
} from "./executions";
import { tr } from "./labels";

const props = defineProps<{ id: string }>();

const containers = useRead(
  "ListContainers",
  () => ({ server: props.id }),
  { refetchInterval: 10_000 },
).data;

const states = computed(() => {
  const list = containers.value ?? [];
  return {
    anyNotRunning: list.some((c) => c.state !== "running"),
    anyRunning: list.some((c) => c.state === "running"),
    anyPaused: list.some((c) => c.state === "paused"),
    anyNotPaused: list.some((c) => c.state !== "paused"),
  };
});
</script>

<template>
  <div class="exec-bar">
    <StartAllContainers v-if="states.anyNotRunning" :id="id" />
    <UnpauseAllContainers v-if="states.anyPaused" :id="id" />
    <RestartAllContainers v-if="states.anyRunning" :id="id" />
    <PauseAllContainers v-if="states.anyRunning" :id="id" />
    <StopAllContainers v-if="states.anyRunning" :id="id" />
    <span v-if="!states.anyRunning && !states.anyPaused" class="ak-muted ak-small">
      {{ tr("docker.allContainersStopped") }}
    </span>
  </div>
</template>

<style scoped>
.exec-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
</style>
