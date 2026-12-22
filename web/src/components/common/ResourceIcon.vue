<script setup lang="ts">
/**
 * Icon for a Komodo resource type.
 *
 * The sidebar, breadcrumbs, list rows and page headers all need "the icon for
 * a Server / Stack / ...". A single map here means adding a resource type is a
 * one-line change instead of a hunt.
 */
import { computed } from "vue";

const props = withDefaults(
  defineProps<{
    type: string;
    /** CSS pixel size for both axes. */
    size?: number;
  }>(),
  { size: 16 },
);

/** 24x24 stroke geometry per resource type. */
const PATHS: Record<string, string> = {
  Server: "M4 5h16v5H4V5Zm0 9h16v5H4v-5ZM7 7.5h.01M7 16.5h.01",
  Swarm: "m12 3 8 4.5-8 4.5-8-4.5L12 3Zm8 9-8 4.5L4 12m16 4.5-8 4.5-8-4.5",
  Stack: "m12 3 9 5-9 5-9-5 9-5Zm9 9-9 5-9-5m18 4-9 5-9-5",
  Deployment: "M5 15c0-4 3-7 7-7h2l-2-2m2 2-2 2m5 3v3a2 2 0 0 1-2 2H6",
  Build: "m14 5 5 5M4 20l4-1 9-9a2.8 2.8 0 0 0-4-4l-9 9-1 4Z",
  Builder: "M4 20V9l5-4 5 4v11M9 20v-5h5v5m5 0V12l-3-2.4",
  Repo: "M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4Zm3 0v13m0 0a3 3 0 0 1 0-6",
  Procedure: "M4 7h6a4 4 0 0 1 4 4v6m0 0 3-3m-3 3-3-3M4 17h3",
  Action: "m5 4 14 8-14 8V4Z",
  Alerter: "M12 3 2 20h20L12 3Zm0 6v5m0 3h.01",
  ResourceSync: "M4 9a6 6 0 0 1 10-3l2 2M20 15a6 6 0 0 1-10 3l-2-2m12-8v4h-4M4 19v-4h4",
  Container: "M3 8h4v4H3V8Zm5 0h4v4H8V8Zm5 0h4v4h-4V8ZM3 13h4v4H3v-4Zm5 0h4v4H8v-4Zm5 0h4v4h-4v-4",
  System: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8-3-1.8-.6.5-1.9-1.6-1.6-1.9.5L14.6 4h-5.2l-.6 1.9-1.9-.5L5.3 7l.5 1.9L4 12l1.8.6-.5 1.9 1.6 1.6 1.9-.5.6 1.9h5.2l.6-1.9 1.9.5 1.6-1.6-.5-1.9L20 12Z",
};

const path = computed(() => PATHS[props.type] ?? PATHS.System);
</script>

<template>
  <svg
    class="resource-glyph"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    role="img"
    :aria-label="type"
  >
    <path :d="path" />
  </svg>
</template>

<style scoped>
/* Sized by the `size` prop, so no fixed-size icon class here. */
.resource-glyph {
  flex: none;
  vertical-align: middle;
}
</style>
