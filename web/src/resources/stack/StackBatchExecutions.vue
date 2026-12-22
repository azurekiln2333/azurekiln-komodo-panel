<script setup lang="ts">
/**
 * Batch Stack executions for the Stacks resource table: every selected Stack
 * goes through one Core batch call (`Batch*` RPCs), with one confirmation
 * naming the Stacks and the action.
 *
 * Mirrors `BatchExecutions` of the Stack resource in
 * `komodo-main/ui/src/resources/stack/index.tsx`, plus the per-service
 * lifecycle batches the Stack table's selection drives (deploy if changed,
 * start / restart / pause / unpause / stop, destroy, check for update).
 *
 * The batch menu only makes a call when Core actually exposes one; the
 * per-Stack lifecycle single-calls (StartStack, RestartStack, ...) do not
 * exist as batch RPCs, so those are fanned out per selected Stack and their
 * failures collected into one toast.
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { useExecute, useWrite, useInvalidate } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button, ConfirmModal } from "@/ui";

/** The batch calls Core serves for a list of Stacks. */
type BatchRpc =
  | "BatchDeployStack"
  | "BatchDeployStackIfChanged"
  | "BatchPullStack"
  | "BatchDestroyStack"
  | "BatchCheckStackForUpdate";

/** The single-Stack executions a batch selection fans out per Stack. */
type SingleRpc =
  | "StartStack"
  | "RestartStack"
  | "PauseStack"
  | "UnpauseStack"
  | "StopStack"
  | "DeployStack"
  | "PullStack"
  | "DestroyStack";

interface BatchAction {
  /** The key of the menu entry, also the i18n label suffix. */
  key: string;
  label: string;
  /** The i18n key for a label (static, for the audit). */
  batch?: BatchRpc;
  single?: SingleRpc;
  danger?: boolean;
}

const props = withDefaults(
  defineProps<{
    /** The names of the selected Stacks (Core batch calls take names). */
    selected?: string[];
  }>(),
  /** The list page mounts this bar before any row is ticked. */
  { selected: () => [] },
);

const { t } = useI18n();
const invalidate = useInvalidate();

const menuOpen = ref(false);
const pending = ref<BatchAction | undefined>(undefined);
const running = ref(false);

const ACTIONS: BatchAction[] = [
  {
    key: "checkForUpdate",
    label: "stacks.executions.checkForUpdate",
    batch: "BatchCheckStackForUpdate",
  },
  { key: "pull", label: "stacks.executions.pullImages", batch: "BatchPullStack" },
  { key: "deploy", label: "stacks.executions.deploy", batch: "BatchDeployStack" },
  {
    key: "deployIfChanged",
    label: "stacks.executions.deployIfChanged",
    batch: "BatchDeployStackIfChanged",
  },
  { key: "start", label: "stacks.executions.start", single: "StartStack" },
  { key: "restart", label: "stacks.executions.restart", single: "RestartStack" },
  { key: "pause", label: "stacks.executions.pause", single: "PauseStack" },
  { key: "unpause", label: "stacks.executions.unpause", single: "UnpauseStack" },
  { key: "stop", label: "stacks.executions.stop", single: "StopStack" },
  {
    key: "destroy",
    label: "stacks.executions.destroy",
    batch: "BatchDestroyStack",
    danger: true,
  },
];

const disabled = computed(() => props.selected.length === 0 || running.value);

const confirmTitle = computed(() =>
  pending.value ? t(pending.value.label) : t("stacks.batch.title"),
);

function pick(action: BatchAction) {
  menuOpen.value = false;
  pending.value = action;
}

/** The batch RPC hooks: one per batch call, selected by the action. */
function useBatchRunner() {
  const deploy = useExecute("BatchDeployStack", { onSuccess: () => done() });
  const deployIfChanged = useExecute("BatchDeployStackIfChanged", {
    onSuccess: () => done(),
  });
  const pull = useExecute("BatchPullStack", { onSuccess: () => done() });
  const destroy = useExecute("BatchDestroyStack", { onSuccess: () => done() });
  const check = useWrite("BatchCheckStackForUpdate", { onSuccess: () => done() });

  function done() {
    invalidate(["ListStacks"], ["GetStackActionState"]);
  }

  return { deploy, deployIfChanged, pull, destroy, check };
}

const runners = useBatchRunner();
const singleDeploy = useExecute("DeployStack", {});
const singlePull = useExecute("PullStack", {});
const singleStart = useExecute("StartStack", {});
const singleRestart = useExecute("RestartStack", {});
const singlePause = useExecute("PauseStack", {});
const singleUnpause = useExecute("UnpauseStack", {});
const singleStop = useExecute("StopStack", {});
const singleDestroy = useExecute("DestroyStack", {});

function singleRunner(rpc: SingleRpc) {
  switch (rpc) {
    case "DeployStack":
      return (stack: string) => singleDeploy.mutateAsync({ stack } as never);
    case "PullStack":
      return (stack: string) => singlePull.mutateAsync({ stack } as never);
    case "StartStack":
      return (stack: string) => singleStart.mutateAsync({ stack } as never);
    case "RestartStack":
      return (stack: string) => singleRestart.mutateAsync({ stack } as never);
    case "PauseStack":
      return (stack: string) => singlePause.mutateAsync({ stack } as never);
    case "UnpauseStack":
      return (stack: string) => singleUnpause.mutateAsync({ stack } as never);
    case "StopStack":
      return (stack: string) => singleStop.mutateAsync({ stack } as never);
    case "DestroyStack":
      return (stack: string) => singleDestroy.mutateAsync({ stack } as never);
  }
}

/** Fan a single-Stack execution out over the selection. */
async function fanOut(rpc: SingleRpc, stacks: string[]) {
  const run = singleRunner(rpc);
  const results = await Promise.allSettled(stacks.map((stack) => run(stack)));
  const failed = stacks.filter((_, index) => results[index]?.status === "rejected");
  if (failed.length) {
    toast(t("stacks.batch.failedSome", { count: failed.length, names: failed.join(", ") }), "error");
  } else {
    toast(t("stacks.batch.done", { count: stacks.length }), "success");
  }
  invalidate(["ListStacks"], ["GetStackActionState"]);
}

async function confirm() {
  const action = pending.value;
  if (!action) return;
  const stacks = [...props.selected];
  pending.value = undefined;
  if (!stacks.length) return;
  running.value = true;
  try {
    if (action.batch) {
      switch (action.batch) {
        case "BatchDeployStack":
          await runners.deploy.mutateAsync({ stacks } as never);
          break;
        case "BatchDeployStackIfChanged":
          await runners.deployIfChanged.mutateAsync({ stacks } as never);
          break;
        case "BatchPullStack":
          await runners.pull.mutateAsync({ stacks } as never);
          break;
        case "BatchDestroyStack":
          await runners.destroy.mutateAsync({ stacks } as never);
          break;
        case "BatchCheckStackForUpdate":
          await runners.check.mutateAsync({ stacks } as never);
          break;
      }
    } else if (action.single) {
      await fanOut(action.single, stacks);
    }
  } catch {
    // `useExecute` / `useWrite` already toasted the failure.
  } finally {
    running.value = false;
  }
}
</script>

<template>
  <div class="stack-batch">
    <Button
      :disabled="disabled"
      :title="t('stacks.batch.execute')"
      @click="menuOpen = !menuOpen"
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
          aria-hidden="true"
        >
          <path d="M7 4l13 8-13 8V4z" />
        </svg>
      </template>
      {{ t("stacks.batch.execute") }}
      <span v-if="selected.length" class="stack-batch__count">{{ selected.length }}</span>
    </Button>

    <div v-if="menuOpen" class="stack-batch__menu ak-menu" role="menu">
      <button
        v-for="action in ACTIONS"
        :key="action.key"
        type="button"
        role="menuitem"
        class="ak-menu-item"
        :class="{ 'is-danger': action.danger }"
        :disabled="disabled"
        @click="pick(action)"
      >
        {{ t(action.label) }}
      </button>
    </div>

    <ConfirmModal
      :open="pending !== undefined"
      :title="confirmTitle"
      :confirm-label="confirmTitle"
      :danger="!!pending?.danger"
      :loading="running"
      @update:open="pending = $event ? pending : undefined"
      @cancel="pending = undefined"
      @confirm="confirm"
    >
      <p>{{ t("stacks.batch.confirm", { count: selected.length }) }}</p>
      <ul class="stack-batch__list">
        <li v-for="stack in selected" :key="stack" class="ak-mono">{{ stack }}</li>
      </ul>
    </ConfirmModal>
  </div>
</template>

<style scoped>
.stack-batch {
  position: relative;
  display: inline-flex;
}

.stack-batch__count {
  margin-left: 6px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--accent-weak);
  color: var(--accent-text);
  font-size: 11.5px;
  line-height: 16px;
}

.stack-batch__menu {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  z-index: 30;
  min-width: 200px;
  padding: 4px;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.14);
}

.stack-batch__list {
  margin: 6px 0 0;
  padding-left: 18px;
  max-height: 220px;
  overflow: auto;
  color: var(--text-2);
  font-size: 12.5px;
}
</style>
