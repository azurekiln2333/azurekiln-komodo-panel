<script setup lang="ts">
/**
 * Restart the Stack (or one of its services) — Compose only, and only while
 * it is up (`running` / `unhealthy`).
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { useExecute } from "@/lib/hooks";
import { Button } from "@/ui";
import { showRestart } from "../actions";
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
const { mutate: restart, isPending } = useExecute(
  "RestartStack",
  mutationOptionsAfterActionState(),
);
const stackBusy = useStackBusy(scope.actionState);
const visible = computed(
  () =>
    scope.loaded.value &&
    showRestart({
      state: scope.state.value,
      swarm: scope.swarm.value,
      projectMissing: scope.projectMissing.value,
      service: props.service,
      containerState: scope.containerState.value,
    }),
);
const busy = computed(() => isPending.value || stackBusy.value);
</script>

<template>
  <Button
    v-if="visible"
    :disabled="busy"
    :title="t('stacks.executions.restart')"
    @click="restart({ stack: id, services: scope.servicesParam.value })"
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
        <path d="M21 12a9 9 0 1 1-3.2-6.9M21 3v6h-6" />
      </svg>
    </template>
    {{ t("stacks.executions.restart") }}
  </Button>
</template>
