<script setup lang="ts">
/**
 * Start / stop the Stack (or one of its services). Compose only: a Swarm Stack
 * is scaled through a deploy. Which of the two shows follows the Stack state,
 * or the service's container state on a Stack service page.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { useExecute } from "@/lib/hooks";
import { Button } from "@/ui";
import { showStartStop } from "../actions";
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

const { mutate: start, isPending: startPending } = useExecute(
  "StartStack",
  mutationOptionsAfterActionState(),
);
const { mutate: stop, isPending: stopPending } = useExecute(
  "StopStack",
  mutationOptionsAfterActionState(),
);
const stackBusy = useStackBusy(scope.actionState);

const shown = computed(() =>
  showStartStop({
    state: scope.state.value,
    swarm: scope.swarm.value,
    service: props.service,
    containerState: scope.containerState.value,
  }),
);
const busyStart = computed(() => startPending.value || stackBusy.value);
const busyStop = computed(() => stopPending.value || stackBusy.value);
const params = computed(() => ({
  stack: props.id,
  services: scope.servicesParam.value,
}));
</script>

<template>
  <template v-if="scope.loaded.value">
    <Button
      v-if="shown.start"
      :disabled="busyStart"
      :title="t('stacks.executions.start')"
      @click="start(params)"
    >
      <template #icon-left>
        <svg class="ak-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M7 4l13 8-13 8V4z" />
        </svg>
      </template>
      {{ t("stacks.executions.start") }}
    </Button>

    <Button
      v-if="shown.stop"
      :disabled="busyStop"
      :title="t('stacks.executions.stop')"
      @click="stop(params)"
    >
      <template #icon-left>
        <svg class="ak-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="6" y="6" width="12" height="12" rx="2" />
        </svg>
      </template>
      {{ t("stacks.executions.stop") }}
    </Button>
  </template>
</template>
