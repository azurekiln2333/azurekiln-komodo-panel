<script setup lang="ts">
/**
 * The Server's Docker tab: Containers / Images / Networks / Volumes.
 *
 * The active sub-view is remembered per browser (`useLocalStorage`), which
 * is what Komodo does — an operator checking images twice in a row should
 * not land on Containers each time. A Server that isn't answering shows a
 * single explanation instead of four empty tables.
 */
import { computed, ref, watch } from "vue";
import { RouterLink } from "vue-router";
import { Types } from "@/api/komodo-client";
import { Segmented, EmptyState } from "@/ui";
import { useLocalStorage } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { useServer } from "../hooks";
import ServerContainers from "./docker/ServerContainers.vue";
import ServerImages from "./docker/ServerImages.vue";
import ServerNetworks from "./docker/ServerNetworks.vue";
import ServerVolumes from "./docker/ServerVolumes.vue";
import { tr } from "../labels";

const props = defineProps<{ id: string }>();

const { t } = useI18n();

type DockerView = "Containers" | "Images" | "Networks" | "Volumes";

const view = useLocalStorage<DockerView>("azurekiln.komodo.server-docker-view", "Containers");

const server = useServer(() => props.id);
const info = computed(() => server.value?.info);
const state = computed(() => info.value?.state ?? Types.ServerState.NotOk);

const unreachable = computed(
  () =>
    state.value === Types.ServerState.NotOk ||
    state.value === Types.ServerState.Disabled,
);

const options = computed(() => [
  { value: "Containers", label: t("docker.containers") },
  { value: "Images", label: t("docker.images") },
  { value: "Networks", label: t("docker.networks") },
  { value: "Volumes", label: t("docker.volumes") },
]);

const active = ref<DockerView>(view.value);
watch(view, (next) => {
  active.value = next;
});
watch(active, (next) => {
  view.value = next;
});
</script>

<template>
  <EmptyState
    v-if="unreachable"
    :title="tr('docker.serverUnreachable')"
    :message="tr('docker.serverUnreachableHint')"
  >
    <template #actions>
      <RouterLink to="/servers" class="ak-btn">{{ t("nav.servers") }}</RouterLink>
    </template>
  </EmptyState>

  <div v-else class="server-docker">
    <Segmented
      v-model="active"
      :options="options"
      :aria-label="t('docker.title')"
    />

    <Transition name="ak-tab-fade" mode="out-in">
      <ServerContainers v-if="active === 'Containers'" :id="id" />
      <ServerImages v-else-if="active === 'Images'" :id="id" />
      <ServerNetworks v-else-if="active === 'Networks'" :id="id" />
      <ServerVolumes v-else :id="id" />
    </Transition>
  </div>
</template>

<style scoped>
.server-docker {
  display: grid;
  gap: 14px;
  min-width: 0;
}
</style>
