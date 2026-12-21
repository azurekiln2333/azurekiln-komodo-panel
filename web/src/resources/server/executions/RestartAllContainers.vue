<script setup lang="ts">
/**
 * `RestartAllContainers`, confirmed with the Server name: this bounces every
 * container on the host, and a mis-click has no undo.
 */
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
const { mutate, isPending } = useExecute("RestartAllContainers");

const busy = computed(
  () =>
    !!(action.value as Record<string, boolean> | undefined)?.restarting_containers,
);
const pending = computed(() => isPending.value || busy.value);

const open = ref(false);
</script>

<template>
  <Button
    :disabled="pending"
    :title="tr('docker.restartAllContainers')"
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
        fill="none"
        stroke="currentColor"
        stroke-width="1.9"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5" />
      </svg>
    </template>
    {{ tr("docker.restartContainers") }}
  </Button>

  <ConfirmModal
    v-model:open="open"
    :title="tr('docker.restartAllContainers')"
    :message="
      tr('docker.restartAllConfirm', { server: server?.name ?? id })
    "
    :confirm-label="t('docker.restart')"
    :loading="pending"
    danger
    @confirm="mutate({ server: id })"
  />
</template>
