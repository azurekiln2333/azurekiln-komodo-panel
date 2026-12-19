<script setup lang="ts">
/**
 * Deployment logs (`GetDeploymentLog` tail + `SearchDeploymentLog` grep),
 * rendered by the shared `LogSection` which already targets a
 * `{ type: "Deployment", deploymentId }` log target.
 *
 * Mirrors the `Log` tab of `komodo-main/ui/src/resources/deployment/tabs.tsx`.
 */
import { useI18n } from "@/i18n";
import LogSection from "@/components/common/LogSection.vue";
import { deploymentIsDownOrUnknown } from "@/resources/deployment/deployment-utils";
import { useDeployment } from "@/resources/deployment/use-deployment";

const props = defineProps<{
  deploymentId: string;
  disabled?: boolean;
}>();

const { t } = useI18n();
const deployment = useDeployment(props.deploymentId);

const state = () => deployment.value?.info.state;
</script>

<template>
  <LogSection
    :target="{ type: 'Deployment', deploymentId }"
    :disabled="disabled || deploymentIsDownOrUnknown(state())"
    :disabled-text="t('deployment.log.unavailableDescription')"
    :title="t('resources.tabLogs')"
  />
</template>
