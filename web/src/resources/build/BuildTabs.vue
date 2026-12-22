<template>
  <div class="build-tabs ak-config-layout">
    <div class="ak-tabs" role="tablist">
      <button
        v-for="tab in tabs"
        :key="tab.value"
        type="button"
        role="tab"
        class="ak-tab"
        :aria-selected="tab.value === view"
        :disabled="tab.disabled"
        @click="view = tab.value"
      >
        {{ tab.label }}
      </button>
    </div>

    <Transition name="ak-tab-fade" mode="out-in">
      <div :key="view" class="tab-panel">
        <BuildConfig
          v-if="view === 'config' && build?.config"
          :id="id"
          :name="build.name"
          :config="build.config"
        />
        <BuildInfo v-else-if="view === 'info'" :id="id" />
        <BuildVersions v-else-if="view === 'versions'" :id="id" />
        <BuildStats v-else-if="view === 'stats'" :id="id" />
        <BuildDeployments v-else-if="view === 'deployments'" :id="id" />
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { Types } from "@/api/komodo-client";
import { usePermissions, useRead } from "@/lib/hooks";
import BuildConfig from "./BuildConfig.vue";
import BuildInfo from "./BuildInfo.vue";
import BuildVersions from "./BuildVersions.vue";
import BuildStats from "./BuildStats.vue";
import BuildDeployments from "./BuildDeployments.vue";
import { useResourceT } from "./use-resource-t";
import { getRunUpdateQuery } from "./resource-kit";

type BuildTab = "config" | "info" | "versions" | "stats" | "deployments";

const props = defineProps<{ id: string }>();
const t = useResourceT();

const build = useRead(
  "GetBuild",
  () => ({ build: props.id }),
  { refetchInterval: 30_000 },
).data;

const perms = usePermissions({ type: "Build", id: props.id });
// Core only returns the dockerfile contents with Write or Inspect.
const infoDisabled = computed(
  () =>
    perms.value.level !== Types.PermissionLevel.Write &&
    !perms.value.specificInspect,
);

const recent = useRead("ListUpdates", {
  query: getRunUpdateQuery({ type: "Build", id: props.id }, "RunBuild" as never),
  page: 0,
});
const hasBeenBuilt = computed(() => !!recent.data.value?.updates?.[0]);

const showInfo = computed(
  () =>
    hasBeenBuilt.value ||
    !!build.value?.config?.files_on_host ||
    !!build.value?.config?.repo ||
    !!build.value?.config?.linked_repo,
);

const deploymentsProbe = useRead("ListDeployments", {
  query: { specific: { build_ids: [props.id] } },
  page: 0,
});
// Known once the list loads: until then the tab stays usable, so a
// remembered Deployments view isn't swapped for Config meanwhile.
const deploymentsDisabled = computed(
  () => !!deploymentsProbe.data.value && !deploymentsProbe.data.value.length,
);

const tabs = computed(() => [
  { value: "config" as const, label: t("resources.build.tabs.config"), disabled: false },
  {
    value: "info" as const,
    label: t("resources.build.tabs.info"),
    disabled: !showInfo.value || infoDisabled.value,
  },
  { value: "versions" as const, label: t("resources.build.tabs.versions"), disabled: false },
  { value: "stats" as const, label: t("resources.build.tabs.stats"), disabled: false },
  {
    value: "deployments" as const,
    label: t("resources.build.tabs.deployments"),
    disabled: deploymentsDisabled.value,
  },
]);

const view = ref<BuildTab>("config");
</script>

<style scoped>
.build-tabs {
  min-width: 0;
}

.tab-panel {
  display: grid;
  gap: 14px;
  min-width: 0;
  padding-top: 14px;
}
</style>
