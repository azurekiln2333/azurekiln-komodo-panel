<script lang="ts">
/**
 * The default component, also exported under its own name: the pages use
 * both `import X from` and `import { X } from`.
 */
export { default as ResourceIcon } from "./ResourceIcon.vue";
</script>

<script setup lang="ts">
/**
 * Icon of a resource type, using the per-type registry's `Icon` component
 * when the resource folder supplies one, and a built-in solid `.ak-ico`
 * fallback otherwise. Every resource icon is a crisp `.ak-ico` mask — never
 * a text glyph or emoji.
 */
import { computed } from "vue";
import {
  Bell,
  CircleHelp,
  GitBranch,
  Hammer,
  Layers,
  ListOrdered,
  Network,
  Play,
  RefreshCw,
  Rocket,
  Server,
  Wrench,
} from "@/ui/ak-icons";
import type { UsableResource } from "@/lib/targets";
import { useResourceComponents } from "./registry";

const props = withDefaults(
  defineProps<{
    type: UsableResource | string;
    id?: string;
    size?: string | number;
    noColor?: boolean;
  }>(),
  { size: 16, noColor: false },
);

const components = useResourceComponents(
  () => props.type as UsableResource,
);
const iconComponent = computed(() => components.value?.Icon);

/** Fallback icon per resource type (`@/ui/ak-icons` solid components). */
const FALLBACKS = {
  Server,
  Swarm: Network,
  Stack: Layers,
  Deployment: Rocket,
  Build: Hammer,
  Repo: GitBranch,
  Procedure: ListOrdered,
  Action: Play,
  ResourceSync: RefreshCw,
  Builder: Wrench,
  Alerter: Bell,
} as const;

const fallback = computed(
  () =>
    (FALLBACKS[props.type as UsableResource] ?? CircleHelp) as unknown,
);
</script>

<template>
  <span class="resource-icon" :class="{ 'no-color': noColor }">
    <component
      :is="iconComponent"
      v-if="iconComponent"
      :id="id"
      :size="size"
      :no-color="noColor"
    />
    <component :is="fallback" v-else :size="size" />
  </span>
</template>

<style scoped>
.resource-icon {
  display: inline-flex;
  align-items: center;
  color: var(--accent);
}

.resource-icon.no-color {
  color: inherit;
}
</style>
