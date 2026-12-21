<template>
  <span class="ak-badge" :class="toneClass">
    {{ state ?? t("resources.common.unknown") }}
  </span>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { Types } from "@/api/komodo-client";
import { useListItem } from "@/lib/hooks";
import { useResourceT } from "./use-resource-t";
import { buildStateIntention } from "./resource-kit";

/** The state pill used in the Build table and header. */
const props = defineProps<{ id: string }>();
const t = useResourceT();

const item = computed(
  () => useListItem("Build", props.id) as Types.BuildListItem | undefined,
);
const state = computed(() => item.value?.info?.state);
const intent = computed(() => buildStateIntention(state.value));

/** Map the Komodo colour intention onto the shared badge tone classes. */
const TONE_CLASS: Record<string, string> = {
  Good: "is-success",
  Warning: "is-warning",
  Critical: "is-danger",
};
const toneClass = computed(() => TONE_CLASS[intent.value] ?? "");
</script>
