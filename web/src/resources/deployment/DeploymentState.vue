<script setup lang="ts">
/**
 * The Deployment state badge, read from `ListDeployments`.
 *
 * Mirrors the `State` component in
 * `komodo-main/ui/src/resources/deployment/index.tsx`.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { StatusBadge, type StatusTone } from "@/ui";
import { deploymentStateIntention } from "@/resources/deployment/deployment-color";
import { useDeployment } from "@/resources/deployment/use-deployment";

const props = defineProps<{ id: string }>();

const { t } = useI18n();
const deployment = useDeployment(props.id);

const state = computed(() => deployment.value?.info.state);
const updateAvailable = computed(() => !!deployment.value?.info.update_available);

/** Map the deployment colour intention onto the UI kit's StatusTone. */
const tone = computed<StatusTone>(() => {
  switch (deploymentStateIntention(state.value, updateAvailable.value)) {
    case "Good":
      return "running";
    case "Warning":
      return "warning";
    case "Critical":
      return "error";
    default:
      return "unknown";
  }
});
</script>

<template>
  <StatusBadge
    :label="state ?? t('common.unknown')"
    :tone="tone"
  />
</template>
