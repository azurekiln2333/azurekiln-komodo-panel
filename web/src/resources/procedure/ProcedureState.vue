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
import { intentionTone, procedureStateIntention } from "./procedure-lib";
import { useResourceT } from "./resource-kit";

/**
 * The Procedure state badge used in the table and the header.
 */
const props = defineProps<{ id: string }>();
const t = useResourceT();

const item = computed(
  () => useListItem("Procedure", props.id) as Types.ProcedureListItem | undefined,
);
const state = computed(() => item.value?.info?.state);
const tone = computed(() =>
  intentionTone(procedureStateIntention(state.value)),
);
</script>
