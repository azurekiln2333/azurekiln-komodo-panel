<template>
  <div class="exec-bar">
    <button
      v-if="!building"
      type="button"
      class="ak-btn is-primary"
      :disabled="pending"
      @click="emitRun"
    >
      {{ t("resources.build.executions.run") }}
    </button>
    <button
      v-else
      type="button"
      class="ak-btn is-danger"
      :disabled="pending"
      @click="runCancel"
    >
      {{ t("resources.build.executions.cancel") }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useExecute, useInvalidate, usePermissions, useRead } from "@/lib/hooks";
import { useResourceT } from "./use-resource-t";

/**
 * Run / Cancel the Build. The action state poll (5s) is what flips the
 * button, exactly like the official executions bar.
 */
const props = defineProps<{ id: string }>();
const t = useResourceT();

const perms = usePermissions({ type: "Build", id: props.id });
const invalidate = useInvalidate();
const actionState = useRead(
  "GetBuildActionState",
  { build: props.id },
  { refetchInterval: 5_000 },
);
const building = computed(
  () => actionState.data.value?.building ?? false,
);

const { mutate: run, isPending: runPending } = useExecute(
  "RunBuild",
  {
    onSuccess: () => {
      invalidate(["GetBuildActionState"]);
    },
  },
);
const { mutate: cancel, isPending: cancelPending } = useExecute(
  "CancelBuild",
  {
    onSuccess: () => {
      invalidate(["GetBuildActionState"]);
    },
  },
);

const pending = computed(() => runPending.value || cancelPending.value);

function emitRun() {
  if (perms.value.canExecute) run({ build: props.id });
}

function runCancel() {
  cancel({ build: props.id });
}
</script>
