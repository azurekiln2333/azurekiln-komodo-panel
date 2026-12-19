<script setup lang="ts">
/**
 * The Server resource page header: name, state badge, region, version and —
 * when a Periphery login was refused — the "invalid public key" confirm
 * action.
 */
import { computed } from "vue";
import { Types } from "@/api/komodo-client";
import EntityHeader from "@/ui/EntityHeader.vue";
import { useI18n } from "@/i18n";
import { useServer } from "./hooks";
import ServerStateBadge from "./ServerStateBadge.vue";
import ServerIcon from "./ServerIcon.vue";
import ConfirmServerPubkey from "./ConfirmServerPubkey.vue";
import { tr } from "./labels";

const props = defineProps<{ id: string }>();

const { t } = useI18n();

const server = useServer(() => props.id);

const status = computed(() => {
  const state = server.value?.info.state;
  if (state === Types.ServerState.Ok) return tr("docker.stateOk");
  if (state === Types.ServerState.Disabled) return t("common.disabled");
  return tr("docker.stateNotOk");
});

const awaitingPubkey = computed(
  () => !!server.value?.info.attempted_public_key,
);
</script>

<template>
  <div class="server-header">
    <EntityHeader
      :title="server?.name ?? id"
      :subtitle="server?.info.region || undefined"
      :level="1"
    >
      <template #icon>
        <ServerIcon :id="id" :size="22" />
      </template>

      <template #badges>
        <ServerStateBadge :id="id" />
        <span class="server-header-status">{{ status }}</span>
      </template>

      <template #actions>
        <ConfirmServerPubkey v-if="awaitingPubkey" :id="id" />
      </template>
    </EntityHeader>
  </div>
</template>

<style scoped>
.server-header {
  display: grid;
  gap: 10px;
}

.server-header-status {
  font-size: 12px;
  color: var(--muted);
}
</style>
