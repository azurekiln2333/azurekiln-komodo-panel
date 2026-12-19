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
 * when the resource folder supplies one, and a built-in fallback glyph
 * otherwise (the shared engine must render before Wave 3 wires all 11
 * resource folders).
 */
import { computed } from "vue";
import {
  Bell,
  Boxes,
  CircleHelp,
  Container,
  GitBranch,
  Hammer,
  Layers,
  ListOrdered,
  PlayCircle,
  RefreshCw,
  Server,
  Ship,
} from "lucide-vue-next";
import type { UsableResource } from "@/lib/targets";
import { useResourceComponents } from "./registry";
import { isIconGlyph } from "./types";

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
const registryIcon = computed(() => components.value?.Icon);

/** A folder may ship a glyph (`📁`) instead of an icon component. */
const iconGlyph = computed(() =>
  isIconGlyph(registryIcon.value) ? registryIcon.value : undefined,
);
const iconComponent = computed(() =>
  isIconGlyph(registryIcon.value) ? undefined : registryIcon.value,
);

/** Fallback glyph per resource type (`lucide-vue-next` components). */
const FALLBACKS = {
  Server,
  Swarm: Ship,
  Stack: Layers,
  Deployment: Container,
  Build: Hammer,
  Repo: GitBranch,
  Procedure: ListOrdered,
  Action: PlayCircle,
  ResourceSync: RefreshCw,
  Builder: Boxes,
  Alerter: Bell,
} as const;

const fallback = computed(
  () =>
    (FALLBACKS[props.type as UsableResource] ?? CircleHelp) as unknown,
);
</script>

<template>
  <span class="resource-icon" :class="{ 'no-color': noColor }">
    <span v-if="iconGlyph" class="resource-icon-glyph">{{ iconGlyph }}</span>
    <component
      :is="iconComponent"
      v-else-if="iconComponent"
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

.resource-icon-glyph {
  line-height: 1;
  font-size: 0.95em;
}
</style>
