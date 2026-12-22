<template>
  <div class="ak-stack-sm">
    <Button
      variant="ghost"
      :disabled="!names.length || running"
      @click="runBatch"
    >
      {{ t("resources.action.executions.run") }}
      <template v-if="names.length">({{ names.length }})</template>
    </Button>
    <p v-if="error" class="ak-text-danger ak-small">{{ error }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { useExecute } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button } from "@/ui";
import { useResourceT } from "./resource-kit";

/**
 * Batch run for selected Actions: Core's `BatchRunAction` takes one
 * multiline pattern, so the selected names are sent one per line.
 */
const props = withDefaults(defineProps<{ names?: string[] }>(), {
  names: () => [],
});
const emit = defineEmits<{ done: [] }>();
const t = useResourceT();

const error = ref("");
const names = computed(() => props.names);

const { mutateAsync: batchRun, isPending: running } = useExecute(
  "BatchRunAction",
  {
    onSuccess: () => {
      emit("done");
    },
  },
);

async function runBatch() {
  if (!names.value.length) return;
  error.value = "";
  try {
    await batchRun({ pattern: names.value.join("\n") });
    toast(t("resources.common.saved"), "info");
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e);
  }
}
</script>
