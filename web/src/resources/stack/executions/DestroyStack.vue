<script setup lang="ts">
/**
 * Destroy a Stack (or one of its services): `docker compose down`, or
 * `docker stack rm` in Swarm mode.
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { useExecute } from "@/lib/hooks";
import { Button, ConfirmModal } from "@/ui";
import { showDestroy } from "../actions";
import {
  mutationOptionsAfterActionState,
  useStackBusy,
  useStackExecutionScope,
} from "./use-execution";

const props = withDefaults(
  defineProps<{ id: string; service?: string }>(),
  { service: undefined },
);

const { t } = useI18n();
const scope = useStackExecutionScope({
  id: () => props.id,
  service: () => props.service,
});

const { mutateAsync: destroy, isPending } = useExecute(
  "DestroyStack",
  mutationOptionsAfterActionState(),
);
const stackBusy = useStackBusy(scope.actionState);
const busy = computed(() => isPending.value || stackBusy.value);
const visible = computed(
  () =>
    scope.loaded.value &&
    showDestroy({
      state: scope.state.value,
      service: props.service,
      containerState: scope.containerState.value,
    }),
);
const open = ref(false);

async function confirm() {
  open.value = false;
  await destroy({
    stack: props.id,
    services: scope.servicesParam.value,
  }).catch(() => undefined);
}
</script>

<template>
  <template v-if="visible">
    <Button variant="danger" :disabled="busy" @click="open = true">
      <template #icon-left>
        <svg
          class="ak-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14" />
        </svg>
      </template>
      {{
        isPending
          ? t("stacks.executions.destroying")
          : t("stacks.executions.destroy")
      }}
    </Button>

    <ConfirmModal
      :open="open"
      :title="t('stacks.executions.confirmDestroyTitle')"
      :confirm-label="t('stacks.executions.destroy')"
      :loading="isPending"
      @update:open="open = $event"
      @cancel="open = false"
      @confirm="confirm"
    >
      <p>
        {{ t("stacks.executions.confirmDestroyBody", { name: scope.target.value }) }}
      </p>
    </ConfirmModal>
  </template>
</template>
