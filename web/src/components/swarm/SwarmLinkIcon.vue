<script setup lang="ts">
/**
 * Icon for a Swarm resource link (Node / Stack / Service / Task / Config / Secret).
 *
 * Mirrors `komodo-main/ui/src/components/swarm/link.tsx`'s
 * `SWARM_LINK_ICONS`: reads the matching Swarm list and derives the
 * colour from the resource's Docker state.
 */
import { computed } from "vue";
import { Boxes, Layers, ListTodo, KeyRound, FileCog, Server, HelpCircle } from "lucide-vue-next";
import { useRead } from "@/lib/hooks";
import {
  swarmNodeStateIntention,
  swarmStateIntention,
  swarmTaskStateIntention,
  swarmIntentionColor,
  type SwarmColorIntention,
} from "@/components/swarm/color";
import type { SwarmResourceType } from "@/components/swarm/types";

const props = withDefaults(
  defineProps<{
    type: SwarmResourceType;
    swarmId?: string;
    resourceId?: string;
    size?: number | string;
  }>(),
  { swarmId: undefined, resourceId: undefined, size: 16 },
);

const iconSize = computed(() => {
  const value = props.size;
  if (typeof value === "number") return value;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : undefined;
});

const enabled = computed(() => !!props.swarmId && !!props.resourceId);

const nodes = useRead(
  "ListSwarmNodes",
  () => ({ swarm: props.swarmId ?? "" }),
  { enabled: computed(() => props.type === "Node" && enabled.value) },
);
const stacks = useRead(
  "ListSwarmStacks",
  () => ({ swarm: props.swarmId ?? "" }),
  { enabled: computed(() => props.type === "Stack" && enabled.value) },
);
const services = useRead(
  "ListSwarmServices",
  () => ({ swarm: props.swarmId ?? "" }),
  { enabled: computed(() => props.type === "Service" && enabled.value) },
);
const tasks = useRead(
  "ListSwarmTasks",
  () => ({ swarm: props.swarmId ?? "" }),
  { enabled: computed(() => props.type === "Task" && enabled.value) },
);
const configs = useRead(
  "ListSwarmConfigs",
  () => ({ swarm: props.swarmId ?? "" }),
  { enabled: computed(() => props.type === "Config" && enabled.value) },
);
const secrets = useRead(
  "ListSwarmSecrets",
  () => ({ swarm: props.swarmId ?? "" }),
  { enabled: computed(() => props.type === "Secret" && enabled.value) },
);

const intention = computed<SwarmColorIntention | undefined>(() => {
  switch (props.type) {
    case "Node":
      return swarmNodeStateIntention(
        nodes.data.value?.find((n) => props.resourceId && n.ID === props.resourceId)?.State,
      );
    case "Stack":
      return swarmStateIntention(
        stacks.data.value?.find((s) => props.resourceId && s.Name === props.resourceId)?.State,
      );
    case "Service":
      return swarmStateIntention(
        services.data.value?.find(
          (s) => props.resourceId && (s.ID === props.resourceId || s.Name === props.resourceId),
        )?.State,
      );
    case "Task": {
      const task = tasks.data.value?.find((t) => props.resourceId && t.ID === props.resourceId);
      return swarmTaskStateIntention(task?.State, task?.DesiredState);
    }
    case "Config":
      return configs.data.value?.find(
        (c) => props.resourceId && (c.ID === props.resourceId || c.Name === props.resourceId),
      )?.InUse
        ? "Good"
        : "Critical";
    case "Secret":
      return secrets.data.value?.find(
        (s) => props.resourceId && (s.ID === props.resourceId || s.Name === props.resourceId),
      )?.InUse
        ? "Good"
        : "Critical";
    default:
      return undefined;
  }
});

const icon = computed(() => {
  switch (props.type) {
    case "Node":
      return Server;
    case "Stack":
      return Boxes;
    case "Service":
      return Layers;
    case "Task":
      return ListTodo;
    case "Config":
      return FileCog;
    case "Secret":
      return KeyRound;
    default:
      return HelpCircle;
  }
});

const color = computed(() =>
  intention.value ? swarmIntentionColor(intention.value) : "var(--muted)",
);
</script>

<template>
  <span class="swarm-link-icon" :style="{ color }" :title="`Swarm ${type}`">
    <component :is="icon" :size="iconSize" :stroke-width="1.8" />
  </span>
</template>

<style scoped>
.swarm-link-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  line-height: 0;
}
</style>
