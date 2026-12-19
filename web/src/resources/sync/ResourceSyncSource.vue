/**
 * `Info.Source`: the sync's file source (Files on Server / linked Repo /
 * git repo / UI Defined).
 */
<script setup lang="ts">
import { computed } from "vue";
import FileSource from "@/components/common/FileSource.vue";
import { useResourceSync } from "./index";

const props = defineProps<{ id: string }>();
const sync = useResourceSync(props.id);
const info = computed(() => sync?.info);
</script>

<template>
  <FileSource :info="info" />
</template>
