<script setup lang="ts">
/**
 * The batch execution menu for the selected docker rows.
 *
 * Containers get the full Komodo set (Start / Restart / Pause / Unpause /
 * Stop / Destroy); images, networks and volumes only have a delete. Each
 * action confirms with a roster of exactly which resources it will hit —
 * a batch delete that lists nothing but "are you sure?" is how production
 * containers disappear.
 *
 * The executions run one at a time rather than with `Promise.all`: Core
 * serialises them per Server anyway, and a sequential loop reports how
 * many actually succeeded.
 */
import { computed, ref } from "vue";
import Button from "@/ui/Button.vue";
import ConfirmModal from "@/ui/ConfirmModal.vue";
import { useExecute } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import {
  useDockerSelection,
  clearDockerSelection,
} from "./selection";
import type { DockerResourceType } from "./types";

type ContainerExecution =
  | "StartContainer"
  | "RestartContainer"
  | "PauseContainer"
  | "UnpauseContainer"
  | "StopContainer"
  | "DestroyContainer";

type AnyExecution =
  | ContainerExecution
  | "DeleteImage"
  | "DeleteNetwork"
  | "DeleteVolume";

const props = withDefaults(
  defineProps<{
    type: DockerResourceType;
    /** Overrides the component's own selection count (a parent table). */
    count?: number;
    compact?: boolean;
  }>(),
  { compact: false },
);

const { t } = useI18n();

const { selected } = useDockerSelection(props.type);
const count = computed(() => props.count ?? selected.value.length);
const CONTAINER_EXECUTIONS: ContainerExecution[] = [
  "StartContainer",
  "RestartContainer",
  "PauseContainer",
  "UnpauseContainer",
  "StopContainer",
];

/** The delete execution of each type. */
const DELETE_EXECUTION: Record<DockerResourceType, AnyExecution> = {
  Container: "DestroyContainer",
  Image: "DeleteImage",
  Network: "DeleteNetwork",
  Volume: "DeleteVolume",
};

function executionLabel(execution: AnyExecution): string {
  switch (execution) {
    case "StartContainer":
      return t("docker.start");
    case "RestartContainer":
      return t("docker.restart");
    case "PauseContainer":
      return t("docker.pause");
    case "UnpauseContainer":
      return t("docker.unpause");
    case "StopContainer":
      return t("docker.stop");
    case "DestroyContainer":
      return t("docker.destroy");
    case "DeleteImage":
      return t("docker.deleteImage");
    case "DeleteNetwork":
      return t("docker.deleteNetwork");
    case "DeleteVolume":
      return t("docker.deleteVolume");
  }
}

/** `"<server_id> <name>"` back into its two parts. */
function splitKey(key: string): [string, string] {
  const index = key.indexOf(" ");
  return [key.slice(0, index), key.slice(index + 1)];
}

function paramsFor(execution: AnyExecution, key: string) {
  void execution;
  const [server, name] = splitKey(key);
  if (props.type === "Container") return { server, container: name };
  return { server, name };
}

const pendingExecution = ref<AnyExecution | undefined>(undefined);
const confirmOpen = ref(false);
const results = ref<{ ok: number; failed: number } | undefined>(undefined);

/** `useExecute` must be called with a concrete type: one per execution. */
const mutations = {
  StartContainer: useExecute("StartContainer"),
  RestartContainer: useExecute("RestartContainer"),
  PauseContainer: useExecute("PauseContainer"),
  UnpauseContainer: useExecute("UnpauseContainer"),
  StopContainer: useExecute("StopContainer"),
  DestroyContainer: useExecute("DestroyContainer"),
  DeleteImage: useExecute("DeleteImage"),
  DeleteNetwork: useExecute("DeleteNetwork"),
  DeleteVolume: useExecute("DeleteVolume"),
} as const;

const running = ref(false);

async function run(execution: AnyExecution) {
  const keys = [...selected.value];
  if (!keys.length) return;
  running.value = true;
  results.value = undefined;
  let ok = 0;
  let failed = 0;
  for (const key of keys) {
    try {
      const mutation = mutations[execution] as {
        mutateAsync: (params: never) => Promise<unknown>;
      };
      await mutation.mutateAsync(paramsFor(execution, key) as never);
      ok += 1;
    } catch {
      failed += 1;
    }
  }
  running.value = false;
  results.value = { ok, failed };
  // The rows are gone after a delete; a stop leaves them selectable.
  if (execution === DELETE_EXECUTION[props.type]) {
    clearDockerSelection(props.type);
  }
}

function choose(execution: AnyExecution) {
  if (!count.value) return;
  pendingExecution.value = execution;
  confirmOpen.value = true;
}

function confirm() {
  const execution = pendingExecution.value;
  confirmOpen.value = false;
  if (!execution) return;
  void run(execution);
}

const available = computed(() =>
  props.type === "Container"
    ? [...CONTAINER_EXECUTIONS, DELETE_EXECUTION.Container]
    : [DELETE_EXECUTION[props.type]],
);

const menuOpen = ref(false);

const confirmMessage = computed(() => {
  const execution = pendingExecution.value;
  if (!execution) return "";
  return t("docker.batchConfirm", {
    action: executionLabel(execution).toLowerCase(),
    count: selected.value.length,
  });
});

/** The roster shown inside the confirmation dialog. */
const roster = computed(() =>
  selected.value.map((key) => {
    const [server, name] = splitKey(key);
    return { server, name };
  }),
);
</script>

<template>
  <div class="batch-exec">
    <div class="batch-anchor">
      <Button
        :disabled="!count || running"
        :title="t('docker.batchExecute')"
        @click="menuOpen = !menuOpen"
      >
        <template #icon-left>
          <svg
            class="ak-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="m9 6 6 6-6 6" />
          </svg>
        </template>
        {{
          selected.length
            ? t("docker.batchExecuteCount", { count: selected.length })
            : t("docker.batchExecute")
        }}
      </Button>

      <Transition name="ak-dropdown-pop">
        <div v-if="menuOpen" class="batch-menu" role="menu">
          <button
            v-for="execution in available"
            :key="execution"
            class="batch-item"
            :class="{
              danger: execution === DELETE_EXECUTION[type],
            }"
            type="button"
            role="menuitem"
            :disabled="running"
            @click="
              menuOpen = false;
              choose(execution);
            "
          >
            {{ executionLabel(execution) }}
          </button>
        </div>
      </Transition>
    </div>

    <Transition name="ak-fade">
      <span v-if="results" class="batch-result ak-small">
        {{
          results.failed
            ? t("docker.batchPartial", {
                ok: results.ok,
                failed: results.failed,
              })
            : t("docker.batchAllOk", { ok: results.ok })
        }}
      </span>
    </Transition>

    <ConfirmModal
      v-model:open="confirmOpen"
      :title="
        pendingExecution
          ? t('docker.batchTitle', {
              action: executionLabel(pendingExecution).toLowerCase(),
            })
          : ''
      "
      :message="confirmMessage"
      :confirm-label="t('common.confirm')"
      :danger="pendingExecution === DELETE_EXECUTION[type]"
      :loading="running"
      @confirm="confirm"
    >
      <p>{{ confirmMessage }}</p>
      <ul class="batch-roster">
        <li v-for="item in roster" :key="`${item.server} ${item.name}`">
          <span class="batch-roster-name">{{ item.name }}</span>
          <span class="batch-roster-server ak-muted ak-small">{{ item.server }}</span>
        </li>
      </ul>
    </ConfirmModal>
  </div>
</template>

<style scoped>
.batch-exec {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.batch-anchor {
  position: relative;
}

.batch-menu {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 40;
  display: grid;
  min-width: 200px;
  padding: 6px;
  background: var(--panel);
  border: 1px solid var(--border-strong);
  border-radius: 10px;
  box-shadow: 0 8px 24px rgba(12, 20, 33, 0.14);
}

.batch-item {
  padding: 7px 10px;
  border: 0;
  border-radius: 7px;
  background: none;
  color: var(--text);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.batch-item:hover:not(:disabled) {
  background: var(--hover);
}

.batch-item.danger {
  color: var(--danger);
}

.batch-item:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.batch-result {
  color: var(--muted);
}

.batch-roster {
  max-height: 220px;
  margin: 10px 0 0;
  padding: 8px 10px;
  overflow-y: auto;
  list-style: none;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--panel-2);
}

.batch-roster li {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 2px 0;
}

.batch-roster-name {
  font-family: var(--mono);
  font-size: 12px;
}

.batch-roster-server {
  text-align: right;
}
</style>
