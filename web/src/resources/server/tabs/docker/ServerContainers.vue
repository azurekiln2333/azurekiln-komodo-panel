<script setup lang="ts">
/**
 * The Server's containers, selectable and prunable in place.
 *
 * `10_000` ms polling matches Komodo: container state is what operators
 * stare at, and the websocket only carries Core's own Update messages, not
 * raw Docker churn.
 */
import { computed } from "vue";
import { useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import ContainersSection from "@/components/docker/ContainersSection.vue";

const props = defineProps<{ id: string }>();

const { t } = useI18n();

const { data, isPending } = useRead(
  "ListContainers",
  () => ({ server: props.id }),
  { refetchInterval: 10_000 },
);

const containers = computed(() => data.value ?? []);
</script>

<template>
  <ContainersSection
    :server-id="id"
    :containers="containers"
    :title="t('docker.containers')"
    :prune="true"
    :selectable="true"
    :loading="isPending"
  />
</template>
