<script setup lang="ts">
/**
 * Pull the Stack's images: `docker compose pull --ignore-buildable`. Compose
 * only (Swarm pulls on deploy), and needs every file on disk (missing files
 * fail the deploy anyway).
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { useExecute } from "@/lib/hooks";
import { Button } from "@/ui";
import { showPull } from "../actions";
import {
  mutationOptionsAfterActionState,
  useStackBusy,
  useStackExecutionScope,
} from "./use-execution";

const props = withDefaults(
  defineProps<{ id: string; service?: string }>(),
  { service: undefined },
);

const { t } = useI18n();
const scope = useStackExecutionScope({
  id: () => props.id,
  service: () => props.service,
});
const { mutate: pull, isPending } = useExecute(
  "PullStack",
  mutationOptionsAfterActionState(),
);
const stackBusy = useStackBusy(scope.actionState);
const pulling = computed(() => !!scope.actionState.data.value?.pulling);
const visible = computed(
  () =>
    scope.loaded.value &&
    showPull({ swarm: scope.swarm.value, missingFiles: scope.missingFiles.value }),
);
const busy = computed(() => isPending.value || stackBusy.value);
const label = computed(() =>
  props.service
    ? t("stacks.executions.pullImage")
    : t("stacks.executions.pullImages"),
);
</script>

<template>
  <Button
    v-if="visible"
    :disabled="busy"
    :title="label"
    @click="pull({ stack: id, services: scope.servicesParam.value })"
  >
    <template #icon-left>
      <svg
        class="ak-icon"
        :class="{ 'ak-spin': pulling }"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M12 4v12m0 0 4-4m-4 4-4-4M4 20h16" />
      </svg>
    </template>
    {{ label }}
  </Button>
</template>
