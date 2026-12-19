<script setup lang="ts">
/**
 * The Server's state chip: state, plus "version mismatch" when Periphery
 * runs another version than Core.
 */
import { computed } from "vue";
import { Types } from "@/api/komodo-client";
import StatusBadge from "@/ui/StatusBadge.vue";
import { useRead } from "@/lib/hooks";
import { serverVersionMismatch } from "@/lib/server-version";
import { useI18n } from "@/i18n";
import { useServer } from "./hooks";
import { tr } from "./labels";

const props = defineProps<{ id: string }>();

const { t } = useI18n();

const coreVersion = useRead("GetVersion", {}).data;
const server = useServer(() => props.id);
const info = computed(() => server.value?.info);

const mismatch = computed(() =>
  serverVersionMismatch(coreVersion.value?.version, info.value?.version),
);

const state = computed(() => info.value?.state ?? Types.ServerState.NotOk);

/** What the badge shows: a mismatch outranks the plain "Ok". */
const label = computed(() => {
  if (state.value === Types.ServerState.Ok && mismatch.value) {
    return tr("docker.stateVersionMismatch");
  }
  if (state.value === Types.ServerState.Ok) return tr("docker.stateOk");
  if (state.value === Types.ServerState.Disabled) return t("common.disabled");
  return tr("docker.stateNotOk");
});

const tone = computed(() => {
  if (state.value === Types.ServerState.Ok && !mismatch.value) return "running";
  if (state.value === Types.ServerState.Ok && mismatch.value) return "warning";
  if (state.value === Types.ServerState.Disabled) return "idle";
  return "error";
});
</script>

<template>
  <StatusBadge :label="label" :tone="tone" />
</template>
