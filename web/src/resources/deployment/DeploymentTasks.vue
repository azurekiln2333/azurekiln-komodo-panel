<script setup lang="ts">
/**
 * Deployment Tasks (Swarm mode only): the Swarm service matching the
 * deployment's container/service name, and its tasks.
 *
 * Mirrors `komodo-main/ui/src/resources/deployment/tasks.tsx`.
 */
import { computed, ref } from "vue";
import { useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { EmptyState } from "@/ui";
import SwarmServiceTasksSection from "@/components/swarm/SwarmServiceTasksSection.vue";
import { deploymentContainerName, useDeployment } from "@/resources/deployment/use-deployment";

const props = defineProps<{ deploymentId: string }>();

const { t } = useI18n();
const deployment = useDeployment(props.deploymentId);
const swarmId = computed(() => deployment.value?.info.swarm_id);

const services = useRead(
  "ListSwarmServices",
  () => ({ swarm: swarmId.value ?? "" }),
  { enabled: computed(() => !!swarmId.value), refetchInterval: 10_000 },
);

const service = computed(() =>
  services.data.value?.find((item) => item.Name === deploymentContainerName(deployment.value)),
);

const search = ref("");
</script>

<template>
  <div class="deployment-tasks">
    <SwarmServiceTasksSection
      v-if="swarmId && service"
      :id="swarmId"
      :service-id="service.ID"
      v-model:search="search"
      :title="t('swarm.tabs.tasks')"
    />
    <section v-else class="deployment-tasks__missing">
      <EmptyState
        :title="t('deployment.tasks.missing')"
        :message="
          swarmId ? t('deployment.tasks.missingService') : t('deployment.tasks.missingSwarm')
        "
      />
    </section>
  </div>
</template>

<style scoped>
.deployment-tasks {
  min-width: 0;
  /* Spans the full row of ResourcePage's .rp-info-grid. */
  grid-column: 1 / -1;
}

.deployment-tasks__missing {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
