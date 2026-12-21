<script setup lang="ts">
/** `UnpauseAllContainers` — resumes every paused container on a Server. */
import { computed } from "vue";
import Button from "@/ui/Button.vue";
import { useExecute, useRead } from "@/lib/hooks";
import { tr } from "../labels";

const props = defineProps<{ id: string }>();
const action = useRead(
  "GetServerActionState",
  () => ({ server: props.id }),
  { refetchInterval: 5_000 },
).data;

const { mutate, isPending } = useExecute("UnpauseAllContainers");

const busy = computed(
  () =>
    !!(action.value as Record<string, boolean> | undefined)?.unpausing_containers,
);
const pending = computed(() => isPending.value || busy.value);
</script>

<template>
  <Button
    :disabled="pending"
    :title="tr('docker.unpauseAllContainers')"
    @click="mutate({ server: id })"
  >
    <template #icon-left>
      <svg
        v-if="pending"
        class="ak-icon ak-spin"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.5"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <path d="M21 12a9 9 0 1 1-6.2-8.56" />
      </svg>
      <svg
        v-else
        class="ak-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="m7 4 12 8-12 8Z" />
      </svg>
    </template>
    {{ tr("docker.unpauseContainers") }}
  </Button>
</template>
