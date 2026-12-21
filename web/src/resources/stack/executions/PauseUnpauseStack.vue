<script setup lang="ts">
/**
 * Pause / unpause the Stack (or one of its services). Compose only — a paused
 * container can't be started, it has to be unpaused first.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { useExecute } from "@/lib/hooks";
import { Button } from "@/ui";
import { showPauseUnpause } from "../actions";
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

const { mutate: pause, isPending: pausePending } = useExecute(
  "PauseStack",
  mutationOptionsAfterActionState(),
);
const { mutate: unpause, isPending: unpausePending } = useExecute(
  "UnpauseStack",
  mutationOptionsAfterActionState(),
);
const stackBusy = useStackBusy(scope.actionState);

const shown = computed(() =>
  showPauseUnpause({
    state: scope.state.value,
    swarm: scope.swarm.value,
    projectMissing: scope.projectMissing.value,
    service: props.service,
    containerState: scope.containerState.value,
  }),
);
const busyPause = computed(() => pausePending.value || stackBusy.value);
const busyUnpause = computed(() => unpausePending.value || stackBusy.value);
const params = computed(() => ({
  stack: props.id,
  services: scope.servicesParam.value,
}));
</script>

<template>
  <template v-if="scope.loaded.value">
    <Button
      v-if="shown.pause"
      :disabled="busyPause"
      :title="t('stacks.executions.pause')"
      @click="pause(params)"
    >
      <template #icon-left>
        <svg class="ak-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M9 5v14M15 5v14" />
        </svg>
      </template>
      {{ t("stacks.executions.pause") }}
    </Button>

    <Button
      v-if="shown.unpause"
      :disabled="busyUnpause"
      :title="t('stacks.executions.unpause')"
      @click="unpause(params)"
    >
      <template #icon-left>
        <svg class="ak-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M7 4l13 8-13 8V4z" />
        </svg>
      </template>
      {{ t("stacks.executions.unpause") }}
    </Button>
  </template>
</template>
