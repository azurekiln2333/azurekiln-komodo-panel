<script setup lang="ts">
/**
 * Deployment Config: deploy target (Swarm or Server), Image / Build, registry
 * account, network + ports + volumes, replicas (Swarm), environment, restart
 * (container), auto-update / poll-for-updates, alerts, command, labels,
 * extra args, termination (container), links, custom name.
 *
 * Mirrors `komodo-main/ui/src/resources/deployment/config/index.tsx` and
 * `config/{image,network,restart,termination}.tsx`.
 */
import { computed } from "vue";
import { Types } from "@/api/komodo-client";
import {
  useConfigCanWrite,
  useRead,
  useWrite,
  useLocalDraft,
  usePermissions,
} from "@/lib/hooks";
import { useI18n } from "@/i18n";
import {
  CodeEditor,
  ConfigItem,
  ConfigLayout,
  ConfigSection,
  FormField,
  InputList,
  Segmented,
  Switch,
} from "@/ui";
import DeployTarget from "@/components/config/DeployTarget.vue";
import ImageRegistryConfig from "@/components/config/ImageRegistryConfig.vue";
import AddExtraArg from "@/components/config/AddExtraArg.vue";
import LinksEditor from "@/components/config/LinksEditor.vue";
import { useFullDeployment } from "@/resources/deployment/use-deployment";
import BuildVersionSelector from "@/resources/deployment/BuildVersionSelector.vue";
import DeploymentNetworkSelector from "@/resources/deployment/DeploymentNetworkSelector.vue";
import {
  DEFAULT_TERM_SIGNAL_LABELS,
  MAX_TIMEOUT_SECONDS,
} from "@/resources/deployment/config-constants";

const props = defineProps<{ id: string }>();

const { t } = useI18n();
const deployment = useFullDeployment(props.id);
const config = computed(() => deployment.value?.config);

const target = { type: "Deployment" as const, id: props.id };
const permissions = usePermissions(target);
const canWriteConfig = useConfigCanWrite(target);
const disabled = computed(() => !permissions.value.canWrite || !canWriteConfig.value);

const { draft: update, setDraft, removeDraft } = useLocalDraft<Partial<Types.DeploymentConfig>>({
  key: `deployment-${props.id}-update-v1`,
  defaultValue: {},
  readOnly: computed(() => disabled.value),
});

const { mutateAsync: updateDeployment, isPending } = useWrite("UpdateDeployment");

const swarms = useRead("ListSwarms", () => ({}));
const swarmsExist = computed(() => (swarms.data.value?.length ?? 0) > 0);

const dirty = computed(() => Object.keys(update.value ?? {}).length > 0);

function patch(partial: Partial<Types.DeploymentConfig>) {
  setDraft({ ...update.value, ...partial });
}

/* ---- derived values (draft over config) ---- */

const image = computed(() => update.value.image ?? config.value?.image);
const buildId = computed(() =>
  image.value?.type === "Build" ? image.value.params.build_id : undefined,
);
const build = useRead(
  "GetBuild",
  () => ({ build: buildId.value ?? "" }),
  { enabled: computed(() => !!buildId.value) },
);

const network = computed(() => update.value.network ?? config.value?.network ?? "host");
const hidePorts = computed(() => network.value === "host" || network.value === "none");
const autoUpdate = computed(() => update.value.auto_update ?? config.value?.auto_update ?? false);
const pollForUpdates = computed(
  () => update.value.poll_for_updates ?? config.value?.poll_for_updates ?? false,
);
const currSwarmId = computed(() => update.value.swarm_id ?? config.value?.swarm_id ?? "");
const currServerId = computed(() => update.value.server_id ?? config.value?.server_id ?? "");
const isBuild = computed(() => image.value?.type === "Build");
const isSwarm = computed(() => !!currSwarmId.value);

const imageRegistryProvider = computed(() => {
  const current = image.value;
  if (current?.type === "Image" && current.params.image) {
    return extractRegistryDomain(current.params.image) ?? "docker.io";
  }
  if (current?.type === "Build") {
    return (
      ((build.data.value?.info as { image_registry_domain?: string } | undefined)
        ?.image_registry_domain) ?? "docker.io"
    );
  }
  return "docker.io";
});

/** The registry triple passed to `ImageRegistryConfig` (`Pushes to:` summary). */
const registryValue = computed(() => ({
  domain: imageRegistryProvider.value,
  account: update.value.image_registry_account ?? config.value?.image_registry_account ?? "",
  organization: "",
}));

/** The registry domain part of an image reference (`nginx:1.27` -> undefined). */
function extractRegistryDomain(reference: string | undefined): string | undefined {
  if (!reference) return undefined;
  const first = reference.split("/")[0];
  if (!first) return undefined;
  if (first.includes(".") || first.includes(":") || first === "localhost") return first;
  return "docker.io";
}

const restartOptions = computed(() =>
  Object.entries(Types.RestartMode).map(([key, value]) => ({
    value,
    label: key,
  })),
);

const signalOptions = computed(() => [
  Types.TerminationSignal.SigTerm,
  Types.TerminationSignal.SigInt,
  Types.TerminationSignal.SigQuit,
  Types.TerminationSignal.SigHup,
]);

const imageTypeOptions = computed(() => [
  { value: "Image", label: t("deployment.config.image") },
  { value: "Build", label: t("resources.types.Build") },
]);

function changeImageType(type: string) {
  if (type === "Build") {
    patch({
      image: {
        type: "Build",
        params: { build_id: "", version: { major: 0, minor: 0, patch: 0 } },
      },
    });
  } else {
    patch({ image: { type: "Image", params: { image: "" } } });
  }
}

async function onSave() {
  await updateDeployment({ id: props.id, config: update.value });
  removeDraft();
}
</script>

<template>
  <ConfigLayout
    v-if="config"
    :dirty="dirty"
    :saving="isPending"
    :can-save="!disabled"
    :can-reset="!disabled"
    :dirty-note="t('resources.common.unsavedChanges')"
    @save="onSave"
    @reset="removeDraft()"
  >
    <!-- Deploy target -->
    <ConfigSection :title="t('deployment.config.target')" label-hidden>
      <DeployTarget
        :swarm-id="currSwarmId"
        :server-id="currServerId"
        :swarms-exist="swarmsExist"
        :disabled="disabled"
        @update:swarm-id="patch({ swarm_id: $event, server_id: '' })"
        @update:server-id="patch({ server_id: $event, swarm_id: '' })"
      />
    </ConfigSection>

    <!-- Image / Build -->
    <ConfigSection
      :title="isBuild ? t('resources.types.Build') : t('resources.deployment.image')"
      :description="t('deployment.config.imageDescription')"
    >
      <FormField :label="t('deployment.config.source')">
        <Segmented
          :model-value="image?.type ?? 'Image'"
          :options="imageTypeOptions"
          :disabled="disabled"
          @update:model-value="changeImageType(String($event))"
        />
      </FormField>

      <template v-if="image?.type === 'Build'">
        <FormField :label="t('resources.types.Build')">
          <input
            class="deployment-config__input"
            :value="image.params.build_id"
            :disabled="disabled"
            placeholder="build-id"
            @input="
              patch({
                image: { ...image, params: { ...image.params, build_id: ($event.target as HTMLInputElement).value } },
              })
            "
          />
        </FormField>
        <FormField :label="t('deployment.config.buildVersion')">
          <BuildVersionSelector
            :build-id="image.params.build_id"
            :selected="image.params.version"
            :disabled="disabled"
            @update:selected="
              patch({ image: { ...image, params: { ...image.params, version: $event } } })
            "
          />
        </FormField>
        <ConfigItem
          :label="t('deployment.config.redeployOnBuild')"
          :description="t('deployment.config.redeployOnBuildDescription')"
        >
          <Switch
            :model-value="update.redeploy_on_build ?? config.redeploy_on_build ?? false"
            :disabled="disabled"
            @update:model-value="patch({ redeploy_on_build: $event })"
          />
        </ConfigItem>
      </template>

      <FormField v-else :label="t('deployment.config.imageName')">
        <input
          class="deployment-config__input"
          :value="image?.type === 'Image' ? image.params.image ?? '' : ''"
          :disabled="disabled"
          placeholder="nginx:1.27"
          @input="
            image?.type === 'Image' &&
              patch({ image: { ...image, params: { image: ($event.target as HTMLInputElement).value } } })
          "
        />
      </FormField>

      <FormField :label="t('deployment.config.registryAccount')">
        <ImageRegistryConfig
          :registry="registryValue"
          :disabled="disabled"
          @update:registry="patch({ image_registry_account: $event.account ?? '' })"
        />
      </FormField>
    </ConfigSection>

    <!-- Network -->
    <ConfigSection :title="t('deployment.config.network')" label-hidden>
      <FormField
        :label="t('deployment.config.networkMode')"
        :description="t('deployment.config.networkModeDescription')"
      >
        <DeploymentNetworkSelector
          :swarm-id="currSwarmId"
          :server-id="currServerId"
          :selected="network"
          :disabled="disabled"
          @select="patch({ network: $event })"
        />
      </FormField>

      <FormField
        v-if="!hidePorts"
        :label="t('deployment.config.ports')"
        :description="t('deployment.config.portsDescription')"
      >
        <CodeEditor
          :model-value="update.ports ?? config.ports ?? '  # 3000:3000'"
          language="key_value"
          :read-only="disabled"
          @update:model-value="patch({ ports: $event })"
        />
      </FormField>

      <FormField
        :label="t('deployment.config.links')"
        :description="t('deployment.config.linksDescription')"
      >
        <LinksEditor
          :model-value="update.links ?? config.links ?? []"
          :disabled="disabled"
          @update:model-value="patch({ links: $event })"
        />
      </FormField>
    </ConfigSection>

    <!-- Replicas (Swarm) -->
    <ConfigSection v-if="isSwarm" :title="t('deployment.config.replicas')" label-hidden>
      <FormField
        :label="t('deployment.config.replicas')"
        :description="t('deployment.config.replicasDescription')"
      >
        <input
          class="deployment-config__input deployment-config__number"
          type="number"
          min="0"
          max="2147483647"
          step="1"
          :value="update.replicas ?? config.replicas ?? 0"
          :disabled="disabled"
          @input="patch({ replicas: Number(($event.target as HTMLInputElement).value) })"
        />
      </FormField>
    </ConfigSection>

    <!-- Environment -->
    <ConfigSection
      :title="t('deployment.config.environment')"
      :description="t('deployment.config.environmentDescription')"
    >
      <FormField>
        <CodeEditor
          :model-value="update.environment ?? config.environment ?? '  # VARIABLE = value'"
          language="key_value"
          :read-only="disabled"
          @update:model-value="patch({ environment: $event })"
        />
      </FormField>
    </ConfigSection>

    <!-- Volumes -->
    <ConfigSection
      :title="t('deployment.config.volumes')"
      :description="t('deployment.config.volumesDescription')"
    >
      <FormField>
        <CodeEditor
          :model-value="update.volumes ?? config.volumes ?? '  # volume:/container/path'"
          language="key_value"
          :read-only="disabled"
          @update:model-value="patch({ volumes: $event })"
        />
      </FormField>
    </ConfigSection>

    <!-- Restart (container) -->
    <ConfigSection v-if="!isSwarm" :title="t('deployment.config.restart')" label-hidden>
      <FormField
        :label="t('deployment.config.restartMode')"
        :description="t('deployment.config.restartModeDescription')"
      >
        <select
          class="deployment-config__select"
          :value="update.restart ?? config.restart ?? ''"
          :disabled="disabled"
          @change="patch({ restart: ($event.target as HTMLSelectElement).value as Types.RestartMode })"
        >
          <option value="">{{ t("common.select") }}</option>
          <option v-for="option in restartOptions" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
      </FormField>
    </ConfigSection>

    <!-- Auto Update (image mode only) -->
    <ConfigSection v-if="!isBuild" :title="t('deployment.config.autoUpdate')" label-hidden>
      <ConfigItem
        :label="t('deployment.config.pollForUpdates')"
        :description="t('deployment.config.pollForUpdatesDescription')"
      >
        <Switch
          :model-value="autoUpdate || pollForUpdates"
          :disabled="disabled || autoUpdate"
          @update:model-value="patch({ poll_for_updates: $event })"
        />
      </ConfigItem>
      <ConfigItem
        :label="t('deployment.config.autoUpdate')"
        :description="t('deployment.config.autoUpdateDescription')"
      >
        <Switch
          :model-value="autoUpdate"
          :disabled="disabled"
          @update:model-value="patch({ auto_update: $event })"
        />
      </ConfigItem>
    </ConfigSection>

    <!-- Alerts -->
    <ConfigSection :title="t('deployment.config.alerts')" label-hidden>
      <ConfigItem
        :label="t('deployment.config.sendAlerts')"
        :description="
          isSwarm
            ? t('deployment.config.sendAlertsSwarmDescription')
            : t('deployment.config.sendAlertsContainerDescription')
        "
      >
        <Switch
          :model-value="update.send_alerts ?? config.send_alerts ?? false"
          :disabled="disabled"
          @update:model-value="patch({ send_alerts: $event })"
        />
      </ConfigItem>
      <ConfigItem
        :label="t('deployment.config.sendUnhealthyAlerts')"
        :description="
          isSwarm
            ? t('deployment.config.sendUnhealthySwarmDescription')
            : t('deployment.config.sendUnhealthyContainerDescription')
        "
      >
        <Switch
          :model-value="update.send_unhealthy_alerts ?? config.send_unhealthy_alerts ?? false"
          :disabled="disabled"
          @update:model-value="patch({ send_unhealthy_alerts: $event })"
        />
      </ConfigItem>
    </ConfigSection>

    <!-- Advanced: name, command, labels, extra args, termination -->
    <ConfigSection :title="t('common.details')">
      <FormField
        :label="t('deployment.config.customName')"
        :description="
          isSwarm
            ? t('deployment.config.customNameServiceDescription')
            : t('deployment.config.customNameContainerDescription')
        "
      >
        <input
          class="deployment-config__input"
          :value="update.custom_name ?? config.custom_name ?? ''"
          :disabled="disabled"
          :placeholder="
            isSwarm
              ? t('deployment.config.customServiceName')
              : t('deployment.config.customContainerName')
          "
          @input="patch({ custom_name: ($event.target as HTMLInputElement).value })"
        />
      </FormField>

      <FormField
        :label="t('deployment.config.command')"
        :description="t('deployment.config.commandDescription')"
      >
        <CodeEditor
          :model-value="update.command ?? config.command ?? ''"
          language="shell"
          :read-only="disabled"
          @update:model-value="patch({ command: $event })"
        />
      </FormField>

      <FormField
        :label="t('deployment.config.labels')"
        :description="t('deployment.config.labelsDescription')"
      >
        <CodeEditor
          :model-value="update.labels ?? config.labels ?? '  # your.docker.label: value'"
          language="key_value"
          :read-only="disabled"
          @update:model-value="patch({ labels: $event })"
        />
      </FormField>

      <FormField
        :label="t('deployment.config.extraArgs')"
        :description="
          isSwarm
            ? t('deployment.config.extraArgsSwarmDescription')
            : t('deployment.config.extraArgsContainerDescription')
        "
      >
        <AddExtraArg type="Deployment" :disabled="disabled" @select="patch({ extra_args: [...(update.extra_args ?? config.extra_args ?? []), $event] })" />
        <InputList
          v-if="(update.extra_args ?? config.extra_args ?? []).length"
          :model-value="update.extra_args ?? config.extra_args ?? []"
          :disabled="disabled"
          mono
          placeholder="--extra-arg=value"
          @update:model-value="patch({ extra_args: $event })"
        />
      </FormField>

      <template v-if="!isSwarm">
        <FormField :label="t('deployment.config.terminationSignal')">
          <select
            class="deployment-config__select"
            :value="update.termination_signal ?? config.termination_signal ?? ''"
            :disabled="disabled"
            @change="patch({ termination_signal: ($event.target as HTMLSelectElement).value as Types.TerminationSignal })"
          >
            <option value="">{{ t("common.select") }}</option>
            <option v-for="signal in signalOptions" :key="signal" :value="signal">
              {{ signal }}
            </option>
          </select>
        </FormField>

        <FormField
          :label="t('deployment.config.terminationTimeout')"
          :description="t('deployment.config.terminationTimeoutDescription')"
        >
          <input
            class="deployment-config__input deployment-config__number"
            type="number"
            min="0"
            :max="MAX_TIMEOUT_SECONDS"
            step="1"
            :value="update.termination_timeout ?? config.termination_timeout ?? 0"
            :disabled="disabled"
            @input="patch({ termination_timeout: Number(($event.target as HTMLInputElement).value) })"
          />
        </FormField>

        <FormField
          :label="t('deployment.config.termSignalLabels')"
          :description="t('deployment.config.termSignalLabelsDescription')"
        >
          <CodeEditor
            :model-value="update.term_signal_labels ?? config.term_signal_labels ?? DEFAULT_TERM_SIGNAL_LABELS"
            language="key_value"
            :read-only="disabled"
            @update:model-value="patch({ term_signal_labels: $event })"
          />
        </FormField>
      </template>
    </ConfigSection>
  </ConfigLayout>
  <p v-else class="deployment-config__loading">{{ t("common.loading") }}</p>
</template>

<style scoped>
.deployment-config__input {
  width: 100%;
  max-width: 420px;
  padding: 7px 10px;
  font: inherit;
  color: var(--text);
  background: var(--panel);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-8, 8px);
}
.deployment-config__number {
  max-width: 160px;
}
.deployment-config__select {
  padding: 7px 10px;
  font: inherit;
  color: var(--text);
  background: var(--panel);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-8, 8px);
}
.deployment-config__loading {
  padding: 24px;
  color: var(--muted);
  font-size: 0.9rem;
}
</style>
