<script setup lang="ts">
/**
 * The Server's Config tab.
 *
 * One `useLocalDraft` holds the pending `Partial<ServerConfig>`: only the
 * fields the operator touched are sent to `UpdateServer`, so a save never
 * writes back a stale copy of a field that changed meanwhile on another
 * tab. The draft is per-user and survives a reload; the sticky Save / Reset
 * bar and `Meta+Enter` come from `ConfigLayout`.
 */
import { computed, reactive, type WritableComputedRef } from "vue";
import { Types } from "@/api/komodo-client";
import {
  ConfigItem,
  ConfigLayout,
  ConfigSection,
  FormField,
  InputList,
  Switch,
} from "@/ui";
import { useConfigCanWrite, useLocalDraft, useWrite } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import ServerMaintenanceWindows from "./ServerMaintenanceWindows.vue";
import LinksEditor from "@/components/config/LinksEditor.vue";
import { useFullServer, useIsServerAvailable } from "../hooks";
import ServerPubkeyField from "./ServerPubkeyField.vue";
import { tr } from "../labels";

const props = defineProps<{ id: string }>();

const { t } = useI18n();

const canWrite = useConfigCanWrite({ type: "Server", id: props.id });
const available = useIsServerAvailable(() => props.id);

const server = useFullServer(() => props.id);
const config = computed(() => server.value?.config);

const { setDraft, removeDraft } = useLocalDraft<Partial<Types.ServerConfig>>({
  key: `server-${props.id}-update-v1`,
  defaultValue: {},
  readOnly: canWrite,
});

const { mutateAsync, isPending: saving } = useWrite("UpdateServer");

/** `draft` is a `Ref<Partial<ServerConfig>>`; the template works on a mutable copy. */
const update = reactive<Partial<Types.ServerConfig>>({});

/**
 * One reactive field: the pending draft value, else the saved config's,
 * else the default. `WritableComputedRef` so `v-model` in the template can
 * write back through it.
 */
const bind = <K extends keyof Types.ServerConfig>(
  key: K,
  fallback: Types.ServerConfig[K],
): WritableComputedRef<Types.ServerConfig[K]> =>
  computed({
    get: () => (update[key] ?? config.value?.[key] ?? fallback) as Types.ServerConfig[K],
    set: (value) => {
      (update as Record<string, unknown>)[key] = value;
      setDraft({ ...update });
    },
  });

const enabled = bind("enabled", false);
const autoRotateKeys = bind("auto_rotate_keys", true);
const address = bind("address", "");
const insecureTls = bind("insecure_tls", true);
const externalAddress = bind("external_address", "");
const region = bind("region", "");
const ignoreMounts = bind("ignore_mounts", [] as string[]) as WritableComputedRef<string[]>;
const statsMonitoring = bind("stats_monitoring", true);
const autoPrune = bind("auto_prune", true);
const sendUnreachable = bind("send_unreachable_alerts", true);
const sendVersionMismatch = bind("send_version_mismatch_alerts", true);
const sendCpu = bind("send_cpu_alerts", true);
const cpuWarning = bind("cpu_warning", 75);
const cpuCritical = bind("cpu_critical", 90);
const sendMem = bind("send_mem_alerts", true);
const memWarning = bind("mem_warning", 75);
const memCritical = bind("mem_critical", 90);
const sendDisk = bind("send_disk_alerts", true);
const diskWarning = bind("disk_warning", 75);
const diskCritical = bind("disk_critical", 90);
const maintenanceWindows = bind("maintenance_windows", [] as Types.MaintenanceWindow[]);
const links = bind("links", [] as string[]) as WritableComputedRef<string[]>;

/** True when the typed address is TLS, so `insecure_tls` is relevant. */
const tlsAddress = computed(() => {
  const value = address.value ?? "";
  return value.length > 0 && !value.startsWith("ws://");
});

function save() {
  if (!config.value) return;
  void mutateAsync({ id: props.id, config: update }).then(() => {
    for (const key of Object.keys(update) as Array<keyof Types.ServerConfig>) {
      delete update[key];
    }
    removeDraft();
  });
}

function reset() {
  for (const key of Object.keys(update)) {
    delete (update as Record<string, unknown>)[key];
  }
  removeDraft();
}

const dirty = computed(() => Object.keys(update).length > 0);
</script>

<template>
  <ConfigLayout
    v-if="config"
    :dirty="dirty"
    :saving="saving"
    :can-save="canWrite"
    :can-reset="true"
    @save="save"
    @reset="reset"
  >
    <ConfigSection :title="tr('docker.sectionGeneral')" :label-hidden="true">
      <ConfigItem
        :label="t('common.enabled')"
        :description="tr('docker.enabledDescription')"
      >
        <Switch v-model="enabled" :aria-label="t('common.enabled')" />
      </ConfigItem>
    </ConfigSection>

    <ConfigSection :title="tr('docker.sectionAuth')">
      <ConfigItem :label-hidden="true">
        <ServerPubkeyField :id="id" :disabled="!canWrite" />
      </ConfigItem>
      <ConfigItem
        :label="tr('docker.autoRotateKeys')"
        :description="tr('docker.autoRotateKeysDescription')"
      >
        <Switch v-model="autoRotateKeys" :aria-label="tr('docker.autoRotateKeys')" />
      </ConfigItem>
    </ConfigSection>

    <ConfigSection :title="tr('docker.sectionAddress')">
      <ConfigItem
        :label="tr('docker.address')"
        :description="tr('docker.addressDescription')"
      >
        <FormField :id="`server-address-${id}`">
          <input
            :id="`server-address-${id}`"
            v-model="address"
            class="ak-input ak-mono"
            type="text"
            placeholder="12.34.56.78:8120"
            :disabled="!canWrite"
            autocomplete="off"
            spellcheck="false"
          />
        </FormField>
      </ConfigItem>

      <ConfigItem
        v-if="tlsAddress"
        :label="tr('docker.insecureTls')"
        :description="tr('docker.insecureTlsDescription')"
      >
        <Switch v-model="insecureTls" :aria-label="tr('docker.insecureTls')" />
      </ConfigItem>

      <ConfigItem
        :label="tr('docker.externalAddress')"
        :description="tr('docker.externalAddressDescription')"
      >
        <FormField :id="`server-external-${id}`">
          <input
            :id="`server-external-${id}`"
            v-model="externalAddress"
            class="ak-input ak-mono"
            type="text"
            placeholder="my.server.int"
            :disabled="!canWrite"
            autocomplete="off"
            spellcheck="false"
          />
        </FormField>
      </ConfigItem>

      <ConfigItem
        :label="t('resources.server.region')"
        :description="tr('docker.regionDescription')"
      >
        <FormField :id="`server-region-${id}`">
          <input
            :id="`server-region-${id}`"
            v-model="region"
            class="ak-input"
            type="text"
            :placeholder="tr('docker.regionPlaceholder')"
            :disabled="!canWrite"
            autocomplete="off"
          />
        </FormField>
      </ConfigItem>
    </ConfigSection>

    <ConfigSection :title="tr('docker.sectionDisks')">
      <ConfigItem
        :label="tr('docker.ignoreMounts')"
        :description="tr('docker.ignoreMountsDescription')"
      >
        <InputList
          v-model="ignoreMounts"
          :placeholder="tr('docker.ignoreMounts')"
          :disabled="!canWrite"
          mono
        />
      </ConfigItem>
    </ConfigSection>

    <ConfigSection :title="tr('docker.sectionMonitoring')">
      <ConfigItem
        :label="tr('docker.statsMonitoring')"
        :description="tr('docker.statsMonitoringDescription')"
      >
        <Switch v-model="statsMonitoring" :aria-label="tr('docker.statsMonitoring')" />
      </ConfigItem>
    </ConfigSection>

    <ConfigSection :title="tr('docker.sectionPruning')">
      <ConfigItem
        :label="tr('docker.autoPrune')"
        :description="tr('docker.autoPruneDescription')"
      >
        <Switch v-model="autoPrune" :aria-label="tr('docker.autoPrune')" />
      </ConfigItem>
    </ConfigSection>

    <ConfigSection :title="tr('docker.sectionLinks')">
      <ConfigItem :label="tr('docker.links')" :description="tr('docker.linksDescription')">
        <LinksEditor v-model="links" :disabled="!canWrite" />
      </ConfigItem>
    </ConfigSection>

    <ConfigSection
      :title="tr('docker.sectionAlerts')"
      :description="tr('docker.sectionAlertsDescription')"
    >
      <ConfigItem
        :label="tr('docker.sendUnreachableAlerts')"
        :description="tr('docker.sendUnreachableAlertsDescription')"
      >
        <Switch
          v-model="sendUnreachable"
          :aria-label="tr('docker.sendUnreachableAlerts')"
        />
      </ConfigItem>

      <ConfigItem
        :label="tr('docker.sendVersionMismatchAlerts')"
        :description="tr('docker.sendVersionMismatchAlertsDescription')"
      >
        <Switch
          v-model="sendVersionMismatch"
          :aria-label="tr('docker.sendVersionMismatchAlerts')"
        />
      </ConfigItem>
    </ConfigSection>

    <ConfigSection :title="tr('docker.sectionCpuAlerts')">
      <ConfigItem label-hidden :label="tr('docker.sendCpuAlerts')">
        <Switch v-model="sendCpu" :label="tr('docker.sendCpuAlerts')" />
      </ConfigItem>
      <ConfigItem
        :label="tr('docker.cpuWarning')"
        :description="tr('docker.cpuWarningDescription')"
      >
        <input v-model.number="cpuWarning" class="ak-input num" type="number" min="0" max="100" :disabled="!canWrite" />
      </ConfigItem>
      <ConfigItem
        :label="tr('docker.cpuCritical')"
        :description="tr('docker.cpuCriticalDescription')"
      >
        <input v-model.number="cpuCritical" class="ak-input num" type="number" min="0" max="100" :disabled="!canWrite" />
      </ConfigItem>
    </ConfigSection>

    <ConfigSection :title="tr('docker.sectionMemAlerts')">
      <ConfigItem :label="tr('docker.sendMemAlerts')">
        <Switch v-model="sendMem" :aria-label="tr('docker.sendMemAlerts')" />
      </ConfigItem>
      <ConfigItem
        :label="tr('docker.memWarning')"
        :description="tr('docker.memWarningDescription')"
      >
        <input v-model.number="memWarning" class="ak-input num" type="number" min="0" max="100" :disabled="!canWrite" />
      </ConfigItem>
      <ConfigItem
        :label="tr('docker.memCritical')"
        :description="tr('docker.memCriticalDescription')"
      >
        <input v-model.number="memCritical" class="ak-input num" type="number" min="0" max="100" :disabled="!canWrite" />
      </ConfigItem>
    </ConfigSection>

    <ConfigSection :title="tr('docker.sectionDiskAlerts')">
      <ConfigItem :label="tr('docker.sendDiskAlerts')">
        <Switch v-model="sendDisk" :aria-label="tr('docker.sendDiskAlerts')" />
      </ConfigItem>
      <ConfigItem
        :label="tr('docker.diskWarning')"
        :description="tr('docker.diskWarningDescription')"
      >
        <input v-model.number="diskWarning" class="ak-input num" type="number" min="0" max="100" :disabled="!canWrite" />
      </ConfigItem>
      <ConfigItem
        :label="tr('docker.diskCritical')"
        :description="tr('docker.diskCriticalDescription')"
      >
        <input v-model.number="diskCritical" class="ak-input num" type="number" min="0" max="100" :disabled="!canWrite" />
      </ConfigItem>
    </ConfigSection>

    <ConfigSection
      :title="tr('docker.sectionMaintenance')"
      :description="tr('docker.maintenanceDescription')"
    >
      <ConfigItem
        label-hidden
      >
        <ServerMaintenanceWindows
          :model-value="maintenanceWindows ?? []"
          :disabled="!canWrite"
          @update:model-value="maintenanceWindows = $event"
        />
      </ConfigItem>
    </ConfigSection>

    <p v-if="!available" class="ak-small ak-muted">
      {{ tr("docker.configUnreachableHint") }}
    </p>
  </ConfigLayout>
</template>

<style scoped>
.num {
  width: 90px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
</style>
