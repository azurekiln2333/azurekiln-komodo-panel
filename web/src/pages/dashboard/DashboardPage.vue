<script setup lang="ts">
/**
 * The Dashboard (`/`) — Komodo's landing page.
 *
 * Layout, top to bottom:
 *  - `ActiveResources` live banner (renders only while Core is executing work)
 *  - toolbar: Recents/Tables segmented toggle, server Show Stats switch,
 *    tags filter (Tables mode only) and the Export TOML trigger
 *  - body: `DashboardRecents` or `DashboardTables`, crossfaded with
 *    `<Transition name="ak-tab-fade" mode="out-in">`
 */
import { computed } from "vue";
import { Download, LayoutDashboard, Table2 } from "@/ui/ak-icons";
import {
  useDashboardPreferences,
  useServerShowStats,
  useSetTitle,
  useTagsFilter,
} from "@/lib/hooks";
import { useI18n } from "@/i18n";
import ExportToml from "@/components/common/ExportToml.vue";
import TagsFilter from "@/components/common/TagsFilter.vue";
import { PageFrame, Segmented, Switch } from "@/ui";
import ActiveResources from "./ActiveResources.vue";
import DashboardRecents from "./DashboardRecents.vue";
import DashboardTables from "./DashboardTables.vue";

const { t } = useI18n();

const { preferences, togglePreference } = useDashboardPreferences();
const showStats = useServerShowStats();
const tags = useTagsFilter();

useSetTitle(t("dashboard.title"));

type DashboardView = "recents" | "tables";

const view = computed<DashboardView>({
  get: () => (preferences.value.showTables ? "tables" : "recents"),
  set: (next) => {
    const showTables = next === "tables";
    if (preferences.value.showTables !== showTables) {
      togglePreference("showTables");
    }
  },
});

const viewOptions = computed(() => [
  { value: "recents" as const, label: t("dashboard.recents") },
  { value: "tables" as const, label: t("dashboard.showTables") },
]);
</script>

<template>
  <PageFrame :title="t('dashboard.title')" :subtitle="t('dashboard.description')">
    <template #actions>
      <div class="dashboard-toolbar">
        <Segmented
          v-model="view"
          :options="viewOptions"
          :aria-label="t('dashboard.title')"
          class="dashboard-toolbar__view"
        >
          <template #icon-recents>
            <LayoutDashboard :size="14" aria-hidden="true" />
          </template>
          <template #icon-tables>
            <Table2 :size="14" aria-hidden="true" />
          </template>
        </Segmented>

        <Switch
          v-model="showStats"
          :label="t('dashboard.serverShowStats')"
        />

        <TagsFilter v-if="view === 'tables'" />

        <ExportToml :tags="view === 'tables' ? tags : undefined">
          <Download :size="14" aria-hidden="true" />
          {{ t("dashboard.exportToml") }}
        </ExportToml>
      </div>
    </template>

    <ActiveResources />

    <Transition name="ak-tab-fade" mode="out-in">
      <DashboardTables v-if="view === 'tables'" key="tables" />
      <DashboardRecents v-else key="recents" />
    </Transition>
  </PageFrame>
</template>

<style scoped>
.dashboard-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.dashboard-toolbar__view {
  flex: none;
}
</style>
