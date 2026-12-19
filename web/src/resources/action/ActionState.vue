<template>
  <StatusBadge
    :label="state ?? t('resources.common.unknown')"
    :tone="tone"
  />
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { Types } from "@/api/komodo-client";
import { StatusBadge } from "@/ui";
import { useListItem } from "@/lib/hooks";
import { actionStateIntention, intentionTone } from "./resource-kit";
import { useResourceT } from "./resource-kit";

/**
 * The Action state badge used in the table and the header.
 */
const props = defineProps<{ id: string }>();
const t = useResourceT();

const item = computed(
  () => useListItem("Action", props.id) as Types.ActionListItem | undefined,
);
const state = computed(() => item.value?.info?.state);
const tone = computed(() => intentionTone(actionStateIntention(state.value)));
</script>
