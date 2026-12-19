<script setup lang="ts">
/**
 * The Servers table, switching between the Standard and Status views on the
 * global `useServerShowStats` preference.
 *
 * Both views are the same query and the same server-side sort, so switching
 * is purely presentational and never refetches.
 */
import { Types } from "@/api/komodo-client";
import { useServerShowStats } from "@/lib/hooks";
import type { DataTableSort } from "@/ui";
import StandardServerTable from "./StandardServerTable.vue";
import StatsServerTable from "./StatsServerTable.vue";

defineProps<{
  resources: Types.ServerListItem[];
  onServerSort?: (sort: { sort_by?: string; sort_desc?: boolean }) => void;
  sort?: DataTableSort | null;
  disableSorting?: boolean;
}>();

const emit = defineEmits<{ (e: "update:sort", sort: DataTableSort | null): void }>();

const showStats = useServerShowStats();
</script>

<template>
  <StatsServerTable
    v-if="showStats"
    :resources="resources"
    :on-server-sort="onServerSort"
    :sort="sort"
    :disable-sorting="disableSorting"
    @update:sort="emit('update:sort', $event)"
  />
  <StandardServerTable
    v-else
    :resources="resources"
    :on-server-sort="onServerSort"
    :sort="sort"
    :disable-sorting="disableSorting"
    @update:sort="emit('update:sort', $event)"
  />
</template>
