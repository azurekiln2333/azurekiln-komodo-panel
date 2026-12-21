<script setup lang="ts">
/**
 * `DeployStackIfChanged` — deploy only when the files (or their deployed hash)
 * changed. Offered next to a plain Deploy so a redeploy of an unchanged Stack
 * is one click away from being skipped.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { useExecute } from "@/lib/hooks";
import { Button } from "@/ui";
import {
  mutationOptionsAfterActionState,
  useStackBusy,
  useStackExecutionScope,
} from "./use-execution";

const props = defineProps<{ id: string }>();

const { t } = useI18n();
const scope = useStackExecutionScope({ id: () => props.id });
const { mutate, isPending } = useExecute(
  "DeployStackIfChanged",
  mutationOptionsAfterActionState(),
);
const stackBusy = useStackBusy(scope.actionState);
const busy = computed(
  () => isPending.value || stackBusy.value || !scope.loaded.value,
);
</script>

<template>
  <Button
    :disabled="busy"
    :title="t('stacks.executions.deployIfChanged')"
    @click="mutate({ stack: id })"
  >
    <template #icon-left>
      <svg class="ak-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 3v12m0 0 4-4m-4 4-4-4M4 21h16" />
      </svg>
    </template>
    {{ t("stacks.executions.deployIfChanged") }}
  </Button>
</template>
