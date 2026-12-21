<script setup lang="ts">
/**
 * Swarm config: manager nodes (`server_ids`), unhealthy alerts,
 * maintenance windows, and quick links.
 *
 * Mirrors `komodo-main/ui/src/resources/swarm/config.tsx`.
 */
import { computed } from "vue";
import { Types } from "@/api/komodo-client";
import { useLocalDraft, usePermissions, useWrite } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { ConfigItem, ConfigLayout, ConfigSection, Switch } from "@/ui";
import ServerIds from "@/components/config/ServerIds.vue";
import LinksEditor from "@/components/config/LinksEditor.vue";
import MaintenanceWindows from "@/components/common/MaintenanceWindows.vue";
import type { MaintenanceWindow as CommonMaintenanceWindow } from "@/components/common/types";
import { useFullSwarm } from "@/resources/swarm/use-swarm";

const props = defineProps<{ id: string }>();

const { t } = useI18n();
const swarm = useFullSwarm(props.id);
const config = computed(() => swarm.value?.config);

// `canWrite` includes Core's `ui_write_disabled` (admins included).
const perms = usePermissions({ type: "Swarm", id: props.id });
const canWrite = computed(() => perms.value.canWrite);
const disabled = computed(() => !canWrite.value);

const draft = useLocalDraft<Partial<Types.SwarmConfig>>({
  key: `swarm-${props.id}-update-v1`,
  defaultValue: {},
  readOnly: false,
});
const update = draft.draft;
const setUpdate = (value: Partial<Types.SwarmConfig>) => draft.setDraft(value);
const dirty = computed(
  () => JSON.stringify(update.value ?? {}) !== JSON.stringify({}),
);

const { mutateAsync: updateSwarm, isPending } = useWrite("UpdateSwarm");

const serverIds = computed(() => update.value.server_ids ?? config.value?.server_ids ?? []);
const sendUnhealthy = computed(
  () => update.value.send_unhealthy_alerts ?? config.value?.send_unhealthy_alerts ?? false,
);
const maintenanceWindows = computed(
  () =>
    (update.value.maintenance_windows ??
      config.value?.maintenance_windows ??
      []) as unknown as CommonMaintenanceWindow[],
);
const links = computed(() => update.value.links ?? config.value?.links ?? []);

function patch(partial: Partial<Types.SwarmConfig>) {
  setUpdate({ ...update.value, ...partial });
}

/** The shared editor edits the widget shape; Core takes its own window type. */
function setMaintenanceWindows(next: CommonMaintenanceWindow[]) {
  patch({
    maintenance_windows: next as unknown as Types.MaintenanceWindow[],
  });
}

async function onSave() {
  await updateSwarm({ id: props.id, config: update.value });
  setUpdate({});
}

function onReset() {
  setUpdate({});
}
</script>

<template>
  <ConfigLayout
    v-if="config"
    :dirty="dirty"
    :saving="isPending"
    :can-save="!disabled"
    @save="onSave"
    @reset="onReset"
  >
    <ConfigSection :title="t('swarm.config.managers')" label-hidden>
      <ConfigItem
        :label="t('swarm.config.managerNodes')"
        :description="t('swarm.config.managerNodesDescription')"
      >
        <ServerIds
          :label="t('swarm.config.managerNodes')"
          :description="t('swarm.config.managerNodesDescription')"
          :server-ids="serverIds"
          :disabled="disabled"
          @update:server-ids="patch({ server_ids: $event })"
        />
      </ConfigItem>
    </ConfigSection>

    <ConfigSection :title="t('swarm.config.alerts')" label-hidden>
      <ConfigItem
        :label="t('swarm.config.sendUnhealthyAlerts')"
        :description="t('swarm.config.sendUnhealthyAlertsDescription')"
      >
        <Switch
          :model-value="sendUnhealthy"
          :disabled="disabled"
          @update:model-value="patch({ send_unhealthy_alerts: $event })"
        />
      </ConfigItem>

      <ConfigItem
        :label="t('swarm.config.maintenance')"
        :description="t('swarm.config.maintenanceDescription')"
      >
        <MaintenanceWindows
          :model-value="maintenanceWindows"
          :disabled="disabled"
          @update:model-value="setMaintenanceWindows"
        />
      </ConfigItem>
    </ConfigSection>

    <ConfigSection :title="t('swarm.config.links')" label-hidden>
      <ConfigItem :label="t('swarm.config.links')" :description="t('swarm.config.linksDescription')">
        <LinksEditor
          :model-value="links"
          :disabled="disabled"
          @update:model-value="patch({ links: $event })"
        />
      </ConfigItem>
    </ConfigSection>
  </ConfigLayout>
  <div v-else class="swarm-config__loading ak-muted">{{ t("common.loading") }}</div>
</template>

<style scoped>
.swarm-config__loading {
  padding: 24px;
  font-size: 0.9rem;
}
.ak-muted {
  color: var(--muted);
}
</style>
