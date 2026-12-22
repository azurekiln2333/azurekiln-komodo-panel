<script setup lang="ts">
/**
 * Deployment inspect tab: `InspectDeploymentContainer` for Server-mode
 * deployments and `InspectDeploymentSwarmService` for Swarm-mode ones.
 *
 * The JSON is rendered read-only through the shared `InspectSection`
 * (Monaco), matching the `Inspect` tab of
 * `komodo-main/ui/src/resources/deployment/tabs.tsx`.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { useReadRequest } from "@/lib/hooks";
import EmptyState from "@/ui/EmptyState.vue";
import InspectSection from "@/components/common/InspectSection.vue";
import { deploymentIsDownOrUnknown } from "@/resources/deployment/deployment-utils";
import { useDeployment } from "@/resources/deployment/use-deployment";

const props = defineProps<{ deploymentId: string }>();

const { t } = useI18n();
const deployment = useDeployment(props.deploymentId);

/** Swarm-mode deployments inspect their Swarm service, not a container. */
const isSwarm = computed(() => !!deployment.value?.info.swarm_id);
const state = computed(() => deployment.value?.info.state);
const disabled = computed(() => deploymentIsDownOrUnknown(state.value));

const request = computed(() =>
  disabled.value || !props.deploymentId
    ? undefined
    : {
        type: (isSwarm.value
          ? "InspectDeploymentSwarmService"
          : "InspectDeploymentContainer") as "InspectDeploymentSwarmService" | "InspectDeploymentContainer",
        params: { deployment: props.deploymentId },
      },
);

const inspect = useReadRequest(request);
</script>

<template>
  <div class="deploy-inspect">
    <EmptyState
      v-if="disabled"
      :title="t('common.unavailable')"
      :description="t('common.noPermissionHint')"
    />
    <p v-else-if="inspect.isPending.value" class="ak-small ak-muted">
      {{ t("common.loading") }}
    </p>
    <p v-else-if="inspect.error.value" class="ak-small ak-muted">
      {{ t("inspect.error") }}
    </p>
    <InspectSection
      v-else
      :title="t('inspect.title')"
      :json="inspect.data.value ?? undefined"
    />
  </div>
</template>

<style scoped>
.deploy-inspect {
  display: grid;
  gap: 10px;
  min-width: 0;
  /* Spans the full row of ResourcePage's .rp-info-grid. */
  grid-column: 1 / -1;
}
</style>
