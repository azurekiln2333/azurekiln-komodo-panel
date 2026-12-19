<script setup lang="ts">
/**
 * Resource Sync page: Config / Info / Execute / Commit tabs.
 *
 * Ported from `resources/sync/tabs.tsx`. The tab set follows the sync's
 * mode (UI-defined syncs hide Info: their file editor is the Config
 * tab), `managed` (the Commit tab only exists in managed mode) and the
 * pending state (Execute only when there is something to execute).
 * Content transitions use `<Transition name="tab-fade">`.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { usePermissions } from "@/lib/hooks";
import { Tabs, type TabItem } from "@/ui";
import { useFullResourceSync, useResourceSync } from "./index";
import { useResourceSyncTabsView, type ResourceSyncTabsView } from "./hooks";
import { syncFilesHidden } from "@/lib/sync";
import ResourceSyncConfig from "./ResourceSyncConfig.vue";
import ResourceSyncInfo from "./ResourceSyncInfo.vue";
import ResourceSyncPending from "./ResourceSyncPending.vue";

const props = defineProps<{ id: string }>();
const { t } = useI18n();

const sync = useFullResourceSync(props.id);
const listItem = useResourceSync(props.id);
const permissions = usePermissions({ type: "ResourceSync", id: props.id });
/** Core only returns the sync files with Write or Inspect on the Sync. */
const infoDisabled = computed(() =>
  syncFilesHidden(permissions.value.level, permissions.value.specific),
);
const { view, setView, hideInfo, showExecute, showCommit } = useResourceSyncTabsView(
  sync.value,
  infoDisabled.value,
);

const tabs = computed<TabItem[]>(() => [
  { value: "Config", label: t("Config") },
  { value: "Info", label: t("Info"), disabled: infoDisabled.value || hideInfo.value },
  { value: "Execute", label: t("Execute"), disabled: !showExecute.value },
  {
    value: "Commit",
    label: t("Commit"),
    disabled: !sync.value?.config?.managed || !showCommit.value,
  },
]);

const activeView = computed<ResourceSyncTabsView>(() => view.value);

const stateIntent = computed(() => {
  switch (listItem?.info?.state) {
    case "Ok":
      return "good";
    case "Syncing":
      return "warning";
    case "Failed":
      return "critical";
    case "Pending":
      return "neutral";
    default:
      return "unknown";
  }
});
</script>

<template>
  <Tabs
    :tabs="tabs"
    :value="activeView"
    @update:value="(value: string) => setView(value as ResourceSyncTabsView)"
  >
    <div class="sync-tabs" :class="`sync-tabs--${stateIntent}`">
      <ResourceSyncConfig v-if="activeView === 'Config'" :id="props.id" />
      <ResourceSyncInfo v-else-if="activeView === 'Info'" :id="props.id" />
      <ResourceSyncPending v-else :id="props.id" :view="activeView as 'Execute' | 'Commit'" />
    </div>
  </Tabs>
</template>
