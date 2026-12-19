<script setup lang="ts">
/**
 * The header's "update available": a `Check` button
 * (`CheckDeploymentForUpdate`) plus a confirmed `Redeploy` when a newer image
 * exists, or a passive badge for users who cannot execute the Deployment.
 *
 * Mirrors `komodo-main/ui/src/resources/deployment/update-available.tsx`.
 */
import { computed, ref } from "vue";
import {
  CheckCircle2,
  RefreshCcw,
  Sparkles,
} from "lucide-vue-next";
import { Types } from "@/api/komodo-client";
import {
  useExecute,
  useInvalidate,
  usePermissions,
  useRead,
  useWrite,
} from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { useI18n } from "@/i18n";
import { Button, ConfirmModal } from "@/ui";
import { useDeployment } from "@/resources/deployment/use-deployment";

const props = defineProps<{ id: string }>();

const { t } = useI18n();
const permissions = usePermissions({ type: "Deployment", id: props.id });
const canExecute = computed(() => permissions.value.canExecute);
const invalidate = useInvalidate();

const deployment = useDeployment(props.id);

/** Only a deployed, non-Build deployment can take an image update. */
const updatable = computed(() => {
  const info = deployment.value?.info;
  if (!info || info.build_id) return false;
  return !(
    info.state === Types.DeploymentState.NotDeployed ||
    info.state === Types.DeploymentState.Unknown
  );
});

const updateAvailable = computed(
  () => updatable.value && !!deployment.value?.info.update_available,
);

const actionState = useRead(
  "GetDeploymentActionState",
  () => ({ deployment: props.id }),
  { refetchInterval: 5_000, enabled: canExecute },
);

const { mutate: checkForUpdate, isPending: checking } = useWrite("CheckDeploymentForUpdate", {
  onSuccess: () => {
    toast(t("deployment.checkedForUpdates"), "success");
    invalidate(["ListDeployments"]);
  },
});

const { mutateAsync: deploy, isPending: deploying } = useExecute("Deploy");
const redeployOpen = ref(false);
const pending = computed(() => deploying.value || !!actionState.data.value?.deploying);

async function onRedeploy() {
  await deploy({ deployment: props.id });
  redeployOpen.value = false;
}
</script>

<template>
  <div v-if="updatable" class="deployment-update">
    <template v-if="!canExecute">
      <span v-if="updateAvailable" class="deployment-update__badge">
        <Sparkles :size="13" />
        {{ t("deployment.updateAvailable") }}
      </span>
    </template>
    <template v-else>
      <Button
        size="sm"
        :title="t('deployment.checkForUpdates')"
        :disabled="checking"
        @click="checkForUpdate({ deployment: id })"
      >
        <CheckCircle2 :size="15" />
        {{ t("deployment.check") }}
      </Button>

      <Button
        v-if="updateAvailable"
        size="sm"
        :disabled="pending"
        @click="redeployOpen = true"
      >
        <RefreshCcw :size="15" />
        {{ t("deployment.updateAvailable") }}
      </Button>

      <ConfirmModal
        v-if="updateAvailable"
        v-model:open="redeployOpen"
        :title="t('deployment.updateAvailable')"
        :confirm-label="t('deployment.executions.redeploy')"
        :confirm-name="deployment?.name ?? id"
        :loading="pending"
        @confirm="onRedeploy"
      >
        <p>{{ t("deployment.redeployConfirm") }}</p>
        <p class="deployment-update__hint">{{ t("deployment.updateAvailableHint") }}</p>
      </ConfirmModal>
    </template>
  </div>
</template>

<style scoped>
.deployment-update {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.deployment-update__badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--accent-text);
  background: var(--accent-weak);
  border-radius: 999px;
}
.deployment-update__hint {
  margin: 8px 0 0;
  font-size: 0.84rem;
  color: var(--muted);
}
</style>
