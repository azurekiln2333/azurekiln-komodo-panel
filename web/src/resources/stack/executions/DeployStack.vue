<script setup lang="ts">
/**
 * Deploy a Stack, or one of its services.
 *
 * Mirrors `DeployStack` in `komodo-main/ui/src/resources/stack/executions.tsx`:
 * while a deploy is in flight the button becomes "Cancel Deploy"; otherwise it
 * deploys, confirming first when it would recreate running containers. Swarm
 * mode only ever deploys the whole Stack, so a service page there shows none.
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { useExecute } from "@/lib/hooks";
import { Button, ConfirmModal } from "@/ui";
import { deployNeedsConfirm, showDeploy } from "../actions";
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

const { mutateAsync: deploy, isPending: deployPending } = useExecute(
  "DeployStack",
  mutationOptionsAfterActionState(),
);
const { mutate: cancel, isPending: cancelPending } = useExecute(
  "CancelStackDeploy",
  mutationOptionsAfterActionState(),
);

const confirmOpen = ref(false);

const deploying = computed(() => !!scope.actionState.data.value?.deploying);
const stackBusy = useStackBusy(scope.actionState);
const busy = computed(() => deployPending.value || cancelPending.value || stackBusy.value);
const visible = computed(
  () =>
    scope.loaded.value &&
    showDeploy({
      state: scope.state.value,
      service: props.service,
      swarm: scope.swarm.value,
    }),
);
const needsConfirm = computed(() =>
  deployNeedsConfirm({
    state: scope.state.value,
    service: props.service,
    containerState: scope.containerState.value,
  }),
);
const label = computed(() =>
  deploying.value
    ? t("stacks.executions.cancelDeploy")
    : t("stacks.executions.deploy"),
);

function params() {
  return { stack: props.id, services: scope.servicesParam.value };
}

function onClick() {
  if (deploying.value) {
    cancel({ stack: props.id });
    return;
  }
  if (!needsConfirm.value) {
    void deploy(params()).catch(() => undefined);
    return;
  }
  confirmOpen.value = true;
}

async function confirmDeploy() {
  confirmOpen.value = false;
  await deploy(params()).catch(() => undefined);
}
</script>

<template>
  <template v-if="visible">
    <Button
      :variant="deploying ? 'danger' : 'primary'"
      :disabled="busy"
      :title="label"
      @click="onClick"
    >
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
          <path v-if="deploying" d="M18 6 6 18M6 6l12 12" />
          <path v-else d="M12 3v12m0 0 4-4m-4 4-4-4M4 21h16" />
        </svg>
      </template>
      {{ label }}
    </Button>

    <ConfirmModal
      v-if="needsConfirm"
      :open="confirmOpen"
      :title="t('stacks.executions.confirmDeployTitle')"
      :confirm-label="t('stacks.executions.deploy')"
      :danger="false"
      :loading="deployPending"
      @update:open="confirmOpen = $event"
      @cancel="confirmOpen = false"
      @confirm="confirmDeploy"
    >
      <p>
        {{ t("stacks.executions.confirmDeployBody", { name: scope.target.value }) }}
      </p>
    </ConfirmModal>
  </template>
</template>
