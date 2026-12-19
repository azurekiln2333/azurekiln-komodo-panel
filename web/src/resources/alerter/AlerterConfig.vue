<script setup lang="ts">
/**
 * Alerter config (`Types.AlerterConfig`).
 *
 * Ported from `resources/alerter/config/index.tsx`: the enabled switch,
 * the endpoint editor (one per endpoint type), the alert-type filter,
 * the resource whitelist / blacklist, and the maintenance windows.
 *
 * The endpoint url is the credential of most endpoints, so it is a
 * `secretKey`: the save confirm dialog shows that it changed, never its
 * value.
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { usePermissions, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { ConfigItem, ConfigLayout, ConfigSection, Switch } from "@/ui";
import MaintenanceWindows from "@/components/common/MaintenanceWindows.vue";
import type { MaintenanceWindow } from "@/components/common/types";
import { useFullAlerter } from "./index";
import AlerterEndpoint from "./AlerterEndpoint.vue";
import AlerterAlertTypes from "./AlerterAlertTypes.vue";
import AlerterResources from "./AlerterResources.vue";
import { Types } from "@/api/komodo-client";

const props = defineProps<{ id: string }>();
const { t } = useI18n();

const alerter = useFullAlerter(props.id);
const permissions = usePermissions({ type: "Alerter", id: props.id });
const canWrite = computed(() => permissions.value.canWrite);
const disabled = computed(() => !canWrite.value);

const config = computed(() => alerter.value?.config);
const update = ref<Partial<Types.AlerterConfig>>({});
const saving = ref(false);

const { mutateAsync } = useWrite("UpdateAlerter");

function pick<K extends keyof Types.AlerterConfig>(key: K): Types.AlerterConfig[K] | undefined {
  if (key in update.value) return update.value[key] as Types.AlerterConfig[K];
  return config.value?.[key];
}

function set(patch: Partial<Types.AlerterConfig>) {
  if (disabled.value) return;
  update.value = { ...update.value, ...patch };
}

const changes = computed(() => {
  const result: Record<string, { field: string; original: unknown; updated: unknown }> = {};
  for (const [field, value] of Object.entries(update.value)) {
    const before = (config.value as Record<string, unknown> | undefined)?.[field];
    if (JSON.stringify(before) !== JSON.stringify(value)) {
      result[field] = { field, original: before, updated: value };
    }
  }
  return result;
});

const dirty = computed(() => Object.keys(changes.value).length > 0);

async function save() {
  if (!dirty.value) return;
  saving.value = true;
  try {
    await mutateAsync({ id: props.id, config: update.value } as never);
    update.value = {};
    toast(t("Alerter updated."), "success");
  } finally {
    saving.value = false;
  }
}

function reset() {
  update.value = {};
}

/** Every alert type an Alerter can filter on (`Test` excluded: a test
 *  alert reaches the tested Alerter whatever its filter). */
const alertTypes = computed(() => pick("alert_types") ?? []);
const resources = computed(() => pick("resources") ?? []);
const exceptResources = computed(() => pick("except_resources") ?? []);
const maintenanceWindows = computed<MaintenanceWindow[]>(
  () => (pick("maintenance_windows") ?? []) as unknown as MaintenanceWindow[],
);
</script>

<template>
  <ConfigLayout
    v-if="config"
    :dirty="dirty"
    :saving="saving"
    :can-save="!disabled"
    @save="save"
    @reset="reset"
  >
    <ConfigSection :title="t('Enabled')" label-hidden>
      <ConfigItem :label="t('Enabled')" :description="t('Whether to send alerts to the endpoint.')">
        <Switch
          :model-value="pick('enabled') ?? false"
          :disabled="disabled"
          :label="t('Enabled')"
          @update:model-value="(value: boolean) => set({ enabled: value })"
        />
      </ConfigItem>
    </ConfigSection>

    <ConfigSection :title="t('Endpoint')" label-hidden>
      <AlerterEndpoint
        :endpoint="pick('endpoint')"
        :disabled="disabled"
        @update:endpoint="(endpoint: Types.AlerterEndpoint) => set({ endpoint })"
      />
    </ConfigSection>

    <ConfigSection :title="t('Filter')" label-hidden>
      <AlerterAlertTypes
        :alert-types="alertTypes"
        :disabled="disabled"
        @update:alert-types="(value: Types.AlertData['type'][]) => set({ alert_types: value })"
      />

      <AlerterResources
        :resources="resources"
        :disabled="disabled"
        :blacklist="false"
        @update:resources="(value: Types.ResourceTarget[]) => set({ resources: value })"
      />

      <AlerterResources
        :resources="exceptResources"
        :disabled="disabled"
        :blacklist="true"
        @update:resources="(value: Types.ResourceTarget[]) => set({ except_resources: value })"
      />
    </ConfigSection>

    <ConfigSection
      :title="t('Maintenance')"
      :description="
        t(
          'Configure maintenance windows to temporarily disable alerts during scheduled maintenance periods. When a maintenance window is active, alerts which would be sent by this alerter will be suppressed.',
        )
      "
    >
      <MaintenanceWindows
        :model-value="maintenanceWindows"
        :disabled="disabled"
        @update:model-value="(value: MaintenanceWindow[]) => set({ maintenance_windows: value as unknown as Types.MaintenanceWindow[] })"
      />
    </ConfigSection>
  </ConfigLayout>
</template>
