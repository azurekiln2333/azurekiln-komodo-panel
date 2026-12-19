<script setup lang="ts">
/**
 * Batch execution operations on Deployments.
 *
 * Core exposes three batch endpoints for Deployments —
 * `BatchDeploy`, `BatchDestroyDeployment` and `BatchCheckDeploymentForUpdate`
 * — each taking a multiline / comma-delimited `pattern` of ids or names plus
 * an optional tag filter. The remaining operations (pull / start / restart /
 * pause / unpause / stop) have no batch endpoint in Core, so they run as one
 * single-resource execution per selected id, reporting how many succeeded.
 *
 * Mirrors the `BatchExecutions` registration of
 * `komodo-main/ui/src/resources/deployment/index.tsx`.
 */
import { computed, ref } from "vue";
import { ChevronDown } from "lucide-vue-next";
import { useExecute, useInvalidate, useWrite } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { Button, ConfirmModal } from "@/ui";

type BatchEndpoint =
  | "BatchDeploy"
  | "BatchDestroyDeployment"
  | "BatchCheckDeploymentForUpdate";

type PerIdAction =
  | "PullDeployment"
  | "StartDeployment"
  | "RestartDeployment"
  | "PauseDeployment"
  | "UnpauseDeployment"
  | "StopDeployment";

type Action = BatchEndpoint | PerIdAction;

const props = withDefaults(
  defineProps<{
    /** Ids selected in the table. */
    ids?: string[];
    /** Pattern of ids / names passed straight to a batch endpoint. */
    pattern?: string;
    /** Optional tag filter passed with a batch request. */
    tags?: string[];
    /** Hide the menu trigger (the parent already owns one). */
    compact?: boolean;
  }>(),
  { ids: () => [], compact: false },
);

const { t } = useI18n();
const invalidate = useInvalidate();

const pattern = computed(() => props.pattern ?? (props.ids ?? []).join("\n"));
const count = computed(() =>
  props.pattern
    ? props.pattern
        .split(/[\n,]/)
        .map((s) => s.trim())
        .filter(Boolean).length
    : (props.ids ?? []).length,
);
const hasSelection = computed(() => count.value > 0);

const ACTIONS: { type: Action; label: string; danger?: boolean }[] = [
  { type: "BatchDeploy", label: "deployment.executions.deploy" },
  { type: "BatchCheckDeploymentForUpdate", label: "deployment.check" },
  { type: "PullDeployment", label: "deployment.executions.pullImage" },
  { type: "StartDeployment", label: "deployment.executions.start" },
  { type: "RestartDeployment", label: "deployment.executions.restart" },
  { type: "PauseDeployment", label: "deployment.executions.pause" },
  { type: "UnpauseDeployment", label: "deployment.executions.unpause" },
  { type: "StopDeployment", label: "deployment.executions.stop" },
  { type: "BatchDestroyDeployment", label: "deployment.executions.destroy", danger: true },
];

/** The three real batch endpoints. `Check` is a Write, the others Execute. */
const batchExecute = {
  BatchDeploy: useExecute("BatchDeploy"),
  BatchDestroyDeployment: useExecute("BatchDestroyDeployment"),
} as const;
const { mutateAsync: batchCheck } = useWrite("BatchCheckDeploymentForUpdate");

/** The per-id fallbacks (no batch endpoint exists for these in Core). */
const perId = {
  PullDeployment: useExecute("PullDeployment"),
  StartDeployment: useExecute("StartDeployment"),
  RestartDeployment: useExecute("RestartDeployment"),
  PauseDeployment: useExecute("PauseDeployment"),
  UnpauseDeployment: useExecute("UnpauseDeployment"),
  StopDeployment: useExecute("StopDeployment"),
} as const;

const menuOpen = ref(false);
const pending = ref<Action | undefined>(undefined);
const confirmOpen = ref(false);
const running = ref(false);
const results = ref<{ ok: number; failed: number } | undefined>(undefined);

const danger = computed(
  () => !!ACTIONS.find((item) => item.type === pending.value)?.danger,
);

const actionLabel = computed(() => {
  const entry = ACTIONS.find((item) => item.type === pending.value);
  return entry ? t(entry.label) : "";
});

async function runBatch() {
  const batchParams = { pattern: pattern.value, tags: props.tags };
  const action = pending.value;
  if (action === "BatchCheckDeploymentForUpdate") {
    await batchCheck(batchParams as never);
  } else if (action === "BatchDeploy" || action === "BatchDestroyDeployment") {
    await batchExecute[action].mutateAsync(batchParams as never);
  } else {
    throw new Error(`Not a batch endpoint: ${String(action)}`);
  }
}

async function runPerId(action: PerIdAction) {
  let ok = 0;
  let failed = 0;
  const mutation = perId[action];
  for (const id of props.ids ?? []) {
    try {
      await mutation.mutateAsync({ deployment: id } as never);
      ok += 1;
    } catch {
      failed += 1;
    }
  }
  return { ok, failed };
}

async function run() {
  const action = pending.value;
  if (!action) return;
  running.value = true;
  results.value = undefined;
  try {
    if (action === "BatchDeploy" || action === "BatchDestroyDeployment" || action === "BatchCheckDeploymentForUpdate") {
      await runBatch();
      results.value = { ok: count.value, failed: 0 };
    } else {
      results.value = await runPerId(action);
    }
  } finally {
    running.value = false;
    invalidate(["ListDeployments"], ["GetDeployment"]);
  }
}

function choose(action: Action) {
  if (!hasSelection.value) return;
  pending.value = action;
  menuOpen.value = false;
  confirmOpen.value = true;
}

function confirm() {
  confirmOpen.value = false;
  void run();
}

const triggerLabel = computed(() =>
  hasSelection.value
    ? t("docker.batchExecuteCount", { count: count.value })
    : t("docker.batchExecute"),
);
</script>

<template>
  <div class="deploy-batch">
    <div v-if="!compact" class="deploy-batch__anchor">
      <Button
        :disabled="!hasSelection || running"
        :title="t('docker.batchExecute')"
        @click="menuOpen = !menuOpen"
      >
        <template #icon-left>
          <ChevronDown :size="15" />
        </template>
        {{ triggerLabel }}
      </Button>

      <Transition name="dropdown-pop">
        <div v-if="menuOpen" class="deploy-batch__menu" role="menu">
          <button
            v-for="action in ACTIONS"
            :key="action.type"
            class="deploy-batch__item"
            :class="{ danger: action.danger }"
            type="button"
            role="menuitem"
            :disabled="running"
            @click="choose(action.type)"
          >
            {{ t(action.label) }}
          </button>
        </div>
      </Transition>
    </div>

    <Transition name="fade">
      <span v-if="results" class="deploy-batch__result small">
        {{
          results.failed
            ? t("docker.batchPartial", { ok: results.ok, failed: results.failed })
            : t("docker.batchAllOk", { ok: results.ok })
        }}
      </span>
    </Transition>

    <ConfirmModal
      v-model:open="confirmOpen"
      :title="t('docker.batchTitle', { action: actionLabel })"
      :message="t('docker.batchConfirm', { action: actionLabel, count })"
      :confirm-label="t('common.confirm')"
      :danger="danger"
      :loading="running"
      @confirm="confirm"
    >
      <p>{{ t("docker.batchConfirm", { action: actionLabel, count }) }}</p>
      <ul class="deploy-batch__roster">
        <li v-for="id in ids" :key="id">{{ id }}</li>
      </ul>
    </ConfirmModal>
  </div>
</template>

<style scoped>
.deploy-batch {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.deploy-batch__anchor {
  position: relative;
}

.deploy-batch__menu {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 40;
  display: grid;
  min-width: 220px;
  padding: 6px;
  background: var(--panel);
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  box-shadow: 0 8px 24px rgba(12, 20, 33, 0.14);
}

.deploy-batch__item {
  padding: 7px 10px;
  border: 0;
  border-radius: 7px;
  background: none;
  color: var(--text);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.deploy-batch__item:hover:not(:disabled) {
  background: var(--hover);
}

.deploy-batch__item.danger {
  color: var(--danger);
}

.deploy-batch__item:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.deploy-batch__result {
  color: var(--muted);
}

.deploy-batch__roster {
  max-height: 220px;
  margin: 10px 0 0;
  padding: 8px 10px;
  overflow-y: auto;
  list-style: none;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--panel-2);
  font-family: var(--mono);
  font-size: 12px;
}

.small {
  font-size: 0.82rem;
}
</style>
