<script setup lang="ts">
/**
 * The small "update available" badge shown in Deployment table rows and
 * dashboard cards (list-item data only, no permission read per row).
 *
 * Mirrors `DeploymentUpdateAvailableBadge` in
 * `komodo-main/ui/src/resources/deployment/update-available.tsx`.
 */
import { computed } from "vue";
import { Sparkles } from "lucide-vue-next";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { useDeployment } from "@/resources/deployment/use-deployment";

const props = defineProps<{ id: string }>();

const { t } = useI18n();
const deployment = useDeployment(props.id);

/**
 * Only a deployed, non-Build deployment can take an image update (a Build
 * redeploys it instead).
 */
const updateAvailable = computed(() => {
  const info = deployment.value?.info;
  if (!info || info.build_id) return false;
  if (
    info.state === Types.DeploymentState.NotDeployed ||
    info.state === Types.DeploymentState.Unknown
  ) {
    return false;
  }
  return !!info.update_available;
});
</script>

<template>
  <span v-if="updateAvailable" class="update-badge" :title="t('deployment.updateAvailableHint')">
    <Sparkles :size="12" />
    {{ t("deployment.updateAvailable") }}
  </span>
</template>

<style scoped>
.update-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 7px;
  font-size: 0.7rem;
  font-weight: 600;
  line-height: 16px;
  white-space: nowrap;
  color: var(--accent-text);
  background: var(--accent-weak);
  border-radius: 999px;
}
</style>
