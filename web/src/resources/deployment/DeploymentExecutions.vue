<script setup lang="ts">
/**
 * Deployment executions — `Deploy` / `Redeploy`, `Cancel Deploy`,
 * `Destroy`, `Pull Image`, `Restart`, `Start` / `Stop`, `Pause` / `Unpause`.
 *
 * Mirrors `komodo-main/ui/src/resources/deployment/executions.tsx`:
 *  - Swarm-mode deployments only support Deploy/Pull/Destroy (Start, Restart,
 *    Pause, Stop are container-only, so they render nothing on Swarm)
 *  - destructive / state-changing actions confirm by typing the deployment name
 *    unless `disable_confirm_dialog` is on
 *  - the termination signal can be chosen when the deployment defines
 *    `term_signal_labels`
 *  - every execution invalidates `GetDeploymentActionState` after it settles
 */
import { computed, ref, watch } from "vue";
import {
  Download,
  Pause,
  PlayCircle,
  PlusCircle,
  RotateCcw,
  Square,
  Trash2,
  XCircle,
} from "lucide-vue-next";
import { Types } from "@/api/komodo-client";
import {
  useExecute,
  useInvalidateActionStateAfter,
  usePermissions,
  useRead,
} from "@/lib/hooks";
import { parseKeyValue } from "@/lib/parse";
import { useI18n } from "@/i18n";
import { Button, ConfirmModal } from "@/ui";
import { deploymentIsUp } from "@/resources/deployment/deployment-utils";
import { useDeployment, useFullDeployment } from "@/resources/deployment/use-deployment";

const props = defineProps<{ id: string }>();

const { t } = useI18n();

const deployment = useDeployment(props.id);
const full = useFullDeployment(props.id);
const actionState = useRead(
  "GetDeploymentActionState",
  () => ({ deployment: props.id }),
  { refetchInterval: 5_000 },
);
const permissions = usePermissions({ type: "Deployment", id: props.id });
const canExecute = computed(() => permissions.value.canExecute);

const config = computed(() => full.value?.config);
const info = computed(() => deployment.value?.info);
const name = computed(() => deployment.value?.name ?? props.id);
const isSwarm = computed(() => !!info.value?.swarm_id);
const state = computed(() => info.value?.state);
const as = computed(() => actionState.data.value);

/** Termination signal options: `term_signal_labels` maps `SIGNAL: label`. */
const termSignals = computed<Types.TerminationSignalLabel[]>(() =>
  parseKeyValue(config.value?.term_signal_labels ?? "").map((pair) => ({
    signal: pair.key as Types.TerminationSignal,
    label: pair.value,
  })),
);

const signal = ref<Types.TerminationSignal | undefined>(undefined);
watch(
  () => config.value?.termination_signal,
  (value) => {
    signal.value = value;
  },
  { immediate: true },
);

const showSignalSelector = computed(() => termSignals.value.length > 1);

const invalidateActionStateAfter = useInvalidateActionStateAfter("GetDeploymentActionState");
const invalidateActionState = () => {
  invalidateActionStateAfter.onSuccess();
};

/* ------------------------------ Deploy ------------------------------ */

const deployOpen = ref(false);
const { mutateAsync: deploy, isPending: deploying } = useExecute("Deploy", {
  onSuccess: invalidateActionState,
});
const { mutate: cancelDeploy, isPending: cancelling } = useExecute("CancelDeploy", {
  onSuccess: invalidateActionState,
});

/** Unknown counts as deployed: Core can't see the container, a deploy recreates it. */
const deployed = computed(() => state.value !== Types.DeploymentState.NotDeployed);
const isDeploying = computed(() => !!as.value?.deploying);

async function onDeploy() {
  await deploy({ deployment: props.id, stop_signal: signal.value });
  deployOpen.value = false;
}

function onCancelDeploy() {
  cancelDeploy({ deployment: props.id });
}

/* ------------------------------ Destroy ----------------------------- */

const destroyOpen = ref(false);
const { mutateAsync: destroy, isPending: destroying } = useExecute(
  "DestroyDeployment",
  { onSuccess: invalidateActionState },
);
const isDestroying = computed(() => destroying.value || !!as.value?.destroying);

async function onDestroy() {
  await destroy({ deployment: props.id, signal: signal.value });
  destroyOpen.value = false;
}

/* ------------------------------ Pull -------------------------------- */

const { mutate: pull, isPending: pulling } = useExecute("PullDeployment", {
  onSuccess: invalidateActionState,
});

/* --------------------------- Restart / Stop -------------------------- */

const restartOpen = ref(false);
const { mutateAsync: restart, isPending: restarting } = useExecute(
  "RestartDeployment",
  { onSuccess: invalidateActionState },
);

async function onRestart() {
  await restart({ deployment: props.id });
  restartOpen.value = false;
}

const stopOpen = ref(false);
const { mutateAsync: stop, isPending: stopping } = useExecute(
  "StopDeployment",
  { onSuccess: invalidateActionState },
);

async function onStop() {
  await stop({ deployment: props.id, signal: signal.value });
  stopOpen.value = false;
}

/* --------------------------- Start / Pause --------------------------- */

const { mutate: start, isPending: starting } = useExecute(
  "StartDeployment",
  { onSuccess: invalidateActionState },
);
const { mutate: unpause, isPending: unpausing } = useExecute(
  "UnpauseDeployment",
  { onSuccess: invalidateActionState },
);
const pauseOpen = ref(false);
const { mutateAsync: pause, isPending: pausing } = useExecute(
  "PauseDeployment",
  { onSuccess: invalidateActionState },
);

async function onPause() {
  await pause({ deployment: props.id });
  pauseOpen.value = false;
}

const isExited = computed(() => state.value === Types.DeploymentState.Exited);
const isPaused = computed(() => state.value === Types.DeploymentState.Paused);
const isNotDeployed = computed(() => state.value === Types.DeploymentState.NotDeployed);
</script>

<template>
  <div v-if="deployment" class="deploy-exec">
    <!-- Deploy / Redeploy / Cancel Deploy -->
    <Button
      v-if="isDeploying"
      variant="danger"
      :disabled="!canExecute || cancelling"
      @click="onCancelDeploy"
    >
      <XCircle :size="15" />
      {{ t("deployment.executions.cancelDeploy") }}
    </Button>
    <Button
      v-else
      variant="primary"
      :disabled="!canExecute || deploying"
      @click="deployOpen = true"
    >
      <PlusCircle :size="15" />
      {{
        deployed
          ? t("deployment.executions.redeploy")
          : t("deployment.executions.deploy")
      }}
    </Button>

    <!-- Pull Image -->
    <Button
      :disabled="!canExecute || pulling || !!as?.pulling"
      @click="pull({ deployment: id })"
    >
      <Download :size="15" />
      {{ t("deployment.executions.pullImage") }}
    </Button>

    <!-- Start (container mode, exited) -->
    <Button
      v-if="!isSwarm && isExited"
      :disabled="!canExecute || starting || !!as?.starting"
      @click="start({ deployment: id })"
    >
      <PlayCircle :size="15" />
      {{ t("deployment.executions.start") }}
    </Button>

    <!-- Stop (container mode, not exited / not deployed) -->
    <Button
      v-if="!isSwarm && !isNotDeployed && !isExited"
      :disabled="!canExecute || stopping || !!as?.stopping"
      @click="stopOpen = true"
    >
      <Square :size="15" />
      {{ t("deployment.executions.stop") }}
    </Button>

    <!-- Restart (container mode, running) -->
    <Button
      v-if="!isSwarm && deploymentIsUp(state)"
      :disabled="!canExecute || restarting || !!as?.restarting"
      @click="restartOpen = true"
    >
      <RotateCcw :size="15" />
      {{ t("deployment.executions.restart") }}
    </Button>

    <!-- Pause / Unpause (container mode) -->
    <Button
      v-if="!isSwarm && isPaused"
      :disabled="!canExecute || unpausing || !!as?.unpausing"
      @click="unpause({ deployment: id })"
    >
      <PlayCircle :size="15" />
      {{ t("deployment.executions.unpause") }}
    </Button>
    <Button
      v-else-if="!isSwarm && deploymentIsUp(state)"
      :disabled="!canExecute || pausing || !!as?.pausing"
      @click="pauseOpen = true"
    >
      <Pause :size="15" />
      {{ t("deployment.executions.pause") }}
    </Button>

    <!-- Destroy -->
    <Button
      v-if="!isNotDeployed"
      variant="danger"
      :disabled="!canExecute || isDestroying"
      @click="destroyOpen = true"
    >
      <Trash2 :size="15" />
      {{ t("deployment.executions.destroy") }}
    </Button>

    <!-- Confirmation dialogs (ConfirmModal owns its own trigger-less modal) -->
    <ConfirmModal
      v-model:open="deployOpen"
      :title="
        deployed
          ? t('deployment.executions.redeployTitle', { name })
          : t('deployment.executions.deployTitle', { name })
      "
      :confirm-label="
        deployed
          ? t('deployment.executions.redeploy')
          : t('deployment.executions.deploy')
      "
      :confirm-name="name"
      :danger="false"
      :loading="deploying"
      @confirm="onDeploy"
    >
      <p>
        {{
          deployed
            ? t("deployment.executions.redeployDescription")
            : t("deployment.executions.deployDescription")
        }}
      </p>
      <div v-if="showSignalSelector" class="deploy-exec__signal">
        <label>{{ t("deployment.terminationSignal") }}</label>
        <select v-model="signal">
          <option v-for="item in termSignals" :key="item.signal" :value="item.signal">
            {{ item.label }}
          </option>
        </select>
      </div>
    </ConfirmModal>

    <ConfirmModal
      v-model:open="stopOpen"
      :title="t('deployment.executions.stopTitle', { name })"
      :confirm-label="t('deployment.executions.stop')"
      :confirm-name="name"
      :loading="stopping || !!as?.stopping"
      @confirm="onStop"
    >
      <p>{{ t("deployment.executions.stopDescription") }}</p>
      <div v-if="showSignalSelector" class="deploy-exec__signal">
        <label>{{ t("deployment.terminationSignal") }}</label>
        <select v-model="signal">
          <option v-for="item in termSignals" :key="item.signal" :value="item.signal">
            {{ item.label }}
          </option>
        </select>
      </div>
    </ConfirmModal>

    <ConfirmModal
      v-model:open="restartOpen"
      :title="t('deployment.executions.restartTitle', { name })"
      :confirm-label="t('deployment.executions.restart')"
      :confirm-name="name"
      :loading="restarting || !!as?.restarting"
      @confirm="onRestart"
    >
      <p>{{ t("deployment.executions.restartDescription") }}</p>
    </ConfirmModal>

    <ConfirmModal
      v-model:open="pauseOpen"
      :title="t('deployment.executions.pauseTitle', { name })"
      :confirm-label="t('deployment.executions.pause')"
      :confirm-name="name"
      :loading="pausing || !!as?.pausing"
      @confirm="onPause"
    >
      <p>{{ t("deployment.executions.pauseDescription") }}</p>
    </ConfirmModal>

    <ConfirmModal
      v-model:open="destroyOpen"
      :title="t('deployment.executions.destroyTitle', { name })"
      :confirm-label="t('deployment.executions.destroy')"
      :confirm-name="name"
      :loading="isDestroying"
      @confirm="onDestroy"
    >
      <p>{{ t("deployment.executions.destroyDescription") }}</p>
      <div v-if="showSignalSelector" class="deploy-exec__signal">
        <label>{{ t("deployment.terminationSignal") }}</label>
        <select v-model="signal">
          <option v-for="item in termSignals" :key="item.signal" :value="item.signal">
            {{ item.label }}
          </option>
        </select>
      </div>
    </ConfirmModal>

    <slot name="extra" />
  </div>
</template>

<style scoped>
.deploy-exec {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.deploy-exec__signal {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 10px;
  font-size: 0.86rem;
  color: var(--muted);
}
.deploy-exec__signal select {
  padding: 5px 9px;
  font: inherit;
  color: var(--text);
  background: var(--panel);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-8, 8px);
}
</style>
