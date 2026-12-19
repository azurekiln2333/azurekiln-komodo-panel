<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { useUser, useSettingsView, useSetTitle } from "@/lib/hooks";
import { PageFrame, Tabs, type TabItem } from "@/ui";
import CoreInfoBanner from "./CoreInfoBanner.vue";
import VariablesTab from "./VariablesTab.vue";
import TagsTab from "./TagsTab.vue";
import ProvidersTab from "./ProvidersTab.vue";
import UsersTab from "./UsersTab.vue";
import OnboardingTab from "./OnboardingTab.vue";
import SupporterTab from "./SupporterTab.vue";
import ResourcesPage from "@/pages/resources/ResourcesPage.vue";
import SettingsLoginTab from "@/pages/settings/login/SettingsLoginTab.vue";

type TabValue =
  | "Variables"
  | "Tags"
  | "Builders"
  | "Alerters"
  | "Providers"
  | "Users"
  | "Login"
  | "Onboard"
  | "Supporter";

const { t } = useI18n();
useSetTitle("settings.title");

const user = useUser().data;
const admin = computed(() => !!user.value?.admin);
// Login providers and trusted issuers are managed by super admins,
// who may lack admin (eg. created with the CLI).
const loginAccess = computed(() => admin.value || !!user.value?.super_admin);
const superAdmin = computed(() => !!user.value?.super_admin);

const view = useSettingsView();
const setView = (next: string) => view.value = next as TabValue;

const allTabs = computed<
  { value: TabValue; label: string; hidden: boolean }[]
>(() => [
  { value: "Variables", label: t("settings.tabs.variables"), hidden: false },
  { value: "Tags", label: t("settings.tabs.tags"), hidden: false },
  { value: "Builders", label: t("settings.tabs.builders"), hidden: false },
  { value: "Alerters", label: t("settings.tabs.alerters"), hidden: false },
  { value: "Providers", label: t("settings.tabs.providers"), hidden: !admin.value },
  { value: "Users", label: t("settings.tabs.users"), hidden: !admin.value },
  { value: "Login", label: t("settings.tabs.login"), hidden: !loginAccess.value },
  { value: "Onboard", label: t("settings.tabs.onboard"), hidden: !admin.value },
  { value: "Supporter", label: t("settings.tabs.supporter"), hidden: !superAdmin.value },
]);

const visibleTabs = computed<TabItem[]>(() =>
  allTabs.value.filter((tab) => !tab.hidden).map(({ value, label }) => ({ value, label })),
);

// The stored view is per browser, not per user, and outlives losing
// admin: only give the tabs a view this user can see.
const currentView = computed<TabValue>(() => {
  const stored = view.value as TabValue | undefined;
  const allowed = allTabs.value.some((tab) => tab.value === stored && !tab.hidden);
  return allowed && stored ? stored : "Variables";
});

function onTabChange(value: string) {
  setView(value as TabValue);
}
</script>

<template>
  <PageFrame :title="t('settings.title')" :description="t('settings.description')">
    <div class="settings-page">
      <CoreInfoBanner />

      <Tabs :tabs="visibleTabs" :value="currentView" @update:value="onTabChange">
        <template #default>
          <VariablesTab v-if="currentView === 'Variables'" />
          <TagsTab v-else-if="currentView === 'Tags'" />
          <ResourcesPage v-else-if="currentView === 'Builders'" type="Builder" />
          <ResourcesPage v-else-if="currentView === 'Alerters'" type="Alerter" />
          <ProvidersTab v-else-if="currentView === 'Providers'" />
          <UsersTab v-else-if="currentView === 'Users'" />
          <SettingsLoginTab v-else-if="currentView === 'Login'" />
          <OnboardingTab v-else-if="currentView === 'Onboard'" />
          <SupporterTab v-else-if="currentView === 'Supporter'" />
        </template>
      </Tabs>
    </div>
  </PageFrame>
</template>

<style scoped>
.settings-page {
  display: grid;
  gap: 16px;
  padding-bottom: 50vh;
}
</style>
