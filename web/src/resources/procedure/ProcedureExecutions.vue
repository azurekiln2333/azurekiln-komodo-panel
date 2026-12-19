<template>
  <div class="exec-bar">
    <Button
      v-if="!running"
      variant="primary"
      :disabled="pending"
      @click="emitRun"
    >
      {{ t("resources.procedure.executions.run") }}
    </Button>
    <Button
      v-else
      variant="danger"
      :disabled="pending"
      @click="runCancel"
    >
      {{ t("resources.procedure.executions.cancel") }}
    </Button>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useExecute, useInvalidateActionStateAfter, usePermissions, useRead } from "@/lib/hooks";
import { Button } from "@/ui";
import { useResourceT } from "./resource-kit";

/**
 * Run / Cancel the Procedure. The action state poll (5s) is what flips the
 * button, exactly like the official executions bar.
 */
const props = defineProps<{ id: string }>();
const t = useResourceT();

const perms = usePermissions({ type: "Procedure", id: props.id });
const actionState = useRead(
  "GetProcedureActionState",
  { procedure: props.id },
  { refetchInterval: 5_000 },
);
const running = computed(
  () => !!actionState.data.value?.running,
);

/**
 * The options of a run / cancel: `useInvalidateActionStateAfter` returns a
 * `setTimeout` handle, which the mutation options reject (they want
 * `void`), so the handle is dropped here.
 */
function invalidateStateAfterRun() {
  const { onSuccess } = useInvalidateActionStateAfter(
    "GetProcedureActionState",
  );
  return {
    onSuccess: () => {
      onSuccess();
    },
  };
}

const { mutate: run, isPending: runPending } = useExecute(
  "RunProcedure",
  invalidateStateAfterRun(),
);
const { mutate: cancel, isPending: cancelPending } = useExecute(
  "CancelProcedure",
  invalidateStateAfterRun(),
);

const pending = computed(() => !!runPending.value || !!cancelPending.value);

function emitRun() {
  if (!perms.value.canExecute) return;
  run({ procedure: props.id });
}

function runCancel() {
  if (!perms.value.canExecute) return;
  cancel({ procedure: props.id });
}
</script>
