<script setup lang="ts">
/** `PauseAllContainers` — freezes every running container on a Server. */
import { computed, ref } from "vue";
import Button from "@/ui/Button.vue";
import ConfirmModal from "@/ui/ConfirmModal.vue";
import { useExecute, useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { useServer } from "../hooks";
import { tr } from "../labels";

const props = defineProps<{ id: string }>();
const { t } = useI18n();

const server = useServer(() => props.id);
const action = useRead(
  "GetServerActionState",
  () => ({ server: props.id }),
  { refetchInterval: 5_000 },
).data;
const { mutate, isPending } = useExecute("PauseAllContainers");

const busy = computed(
  () => !!(action.value as Record<string, boolean> | undefined)?.pausing_containers,
);
const pending = computed(() => isPending.value || busy.value);

const open = ref(false);
</script>

<template>
  <Button
    :disabled="pending"
    :title="tr('docker.pauseAllContainers')"
    @click="open = true"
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
        fill="currentColor"
        aria-hidden="true"
      >
        <rect x="6" y="5" width="4" height="14" rx="1" />
        <rect x="14" y="5" width="4" height="14" rx="1" />
      </svg>
    </template>
    {{ tr("docker.pauseContainers") }}
  </Button>

  <ConfirmModal
    v-model:open="open"
    :title="tr('docker.pauseAllContainers')"
    :message="tr('docker.pauseAllConfirm', { server: server?.name ?? id })"
    :confirm-label="t('docker.pause')"
    :loading="pending"
    danger
    @confirm="mutate({ server: id })"
  />
</template>
