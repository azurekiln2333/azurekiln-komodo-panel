<template>
  <div class="exec-selector">
    <select
      class="ak-select"
      :value="type"
      :disabled="disabled"
      :aria-label="t('resources.procedure.execution')"
      @change="onChange"
    >
      <option value="None">{{ t("resources.procedure.execution.none") }}</option>
      <option v-for="option in options" :key="option" :value="option">
        {{ fmtUpperCamelcase(option) }}
      </option>
    </select>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { Types } from "@/api/komodo-client";
import { useUser } from "@/lib/hooks";
import { stageExecutionTypes } from "../procedure-lib";
import { fmtUpperCamelcase, useResourceT } from "../resource-kit";
import { PROCEDURE_EXECUTION_TYPES } from "./execution-types";

/**
 * Picks the execution type of one `EnabledExecution`: every type the editor
 * knows, except `None` (offered separately) and, for a non admin, the ones
 * Core refuses a non admin's save with (`stageExecutionTypes`).
 */
const props = withDefaults(
  defineProps<{
    type: Types.Execution["type"];
    onSelect?: (type: Types.Execution["type"]) => void;
    disabled?: boolean;
  }>(),
  { disabled: false },
);

const emit = defineEmits<{ select: [type: Types.Execution["type"]] }>();
const t = useResourceT();

const user = useUser();
const admin = computed(() => !!user.data.value?.admin);
const options = computed(() =>
  stageExecutionTypes(PROCEDURE_EXECUTION_TYPES, admin.value),
);

function onChange(event: Event) {
  const next = (event.target as HTMLSelectElement)
    .value as Types.Execution["type"];
  props.onSelect?.(next);
  emit("select", next);
}
</script>

<style scoped>
.exec-selector {
  display: flex;
  min-width: 0;
}

.exec-selector .ak-select {
  flex: 1 1 auto;
  min-width: 0;
}
</style>
