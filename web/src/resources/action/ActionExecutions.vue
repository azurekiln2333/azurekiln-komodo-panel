<template>
  <div class="exec-bar">
    <Button
      v-if="!running"
      variant="primary"
      :disabled="pending"
      @click="emitRun"
    >
      {{ t("resources.action.executions.run") }}
    </Button>
    <Button v-else variant="danger" :disabled="pending" @click="runCancel">
      {{ t("resources.action.executions.cancel") }}
    </Button>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useExecute, useInvalidateActionStateAfter, usePermissions, useRead } from "@/lib/hooks";
import { Button } from "@/ui";
import { useResourceT } from "./resource-kit";

/**
 * Run / Cancel the Action. The action state poll (5s) flips the button,
 * exactly like the official executions bar. `RunAction` always sends
 * `args: {}` from here: the run values a script reads are its default
 * arguments, applied by Core.
 */
const props = defineProps<{ id: string }>();
const t = useResourceT();

const perms = usePermissions({ type: "Action", id: props.id });
const actionState = useRead(
  "GetActionActionState",
  { action: props.id },
  { refetchInterval: 5_000 },
).data;
const running = computed(() => (actionState.value?.running ?? 0) > 0);

function invalidateStateAfterRun() {
  const { onSuccess } = useInvalidateActionStateAfter("GetActionActionState");
  return {
    onSuccess: () => {
      onSuccess();
    },
  };
}

const { mutate: run, isPending: runPending } = useExecute(
  "RunAction",
  invalidateStateAfterRun(),
);
const { mutate: cancel, isPending: cancelPending } = useExecute(
  "CancelAction",
  invalidateStateAfterRun(),
);

const pending = computed(() => !!runPending.value || !!cancelPending.value);

function emitRun() {
  if (!perms.value.canExecute) return;
  run({ action: props.id, args: {} });
}

function runCancel() {
  if (!perms.value.canExecute) return;
  cancel({ action: props.id });
}
</script>
