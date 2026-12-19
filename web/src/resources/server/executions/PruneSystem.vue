<script setup lang="ts">
/** `PruneSystem` for the Server resource header. */
import PruneButton from "@/components/docker/PruneButton.vue";

defineProps<{ id: string }>();
</script>

<template>
  <PruneButton :server-id="id" kind="System" />
</template>
