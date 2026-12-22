<template>
  <div class="procedure-stage-executions">
    <div class="procedure-stages">
      <ProcedureStage
        v-for="(stage, index) in stages"
        :key="index"
        :stage="stage"
        :disabled="disabled"
        :can-move-up="index > 0"
        :can-move-down="index < stages.length - 1"
        @update="(next: Types.ProcedureStage) => setStage(index, next)"
        @remove="removeStage(index)"
        @move-up="moveStage(index, -1)"
        @move-down="moveStage(index, 1)"
        @insert-above="insertStage(index)"
        @insert-below="insertStage(index + 1)"
      />
    </div>

    <button
      v-if="!disabled"
      type="button"
      class="ak-btn is-ghost procedure-add-stage"
      @click="insertStage(stages.length)"
    >
      + {{ t("resources.procedure.addStage") }}
    </button>

    <p v-if="!stages.length" class="ak-muted">
      {{ t("resources.procedure.noStages") }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { Types } from "@/api/komodo-client";
import { newStage } from "../procedure-lib";
import { useResourceT } from "../resource-kit";
import ProcedureStage from "./ProcedureStage.vue";

/**
 * The Stages group of a Procedure config: an ordered list of stages, each
 * with its own parallel executions. Order matters — stages run in
 * sequence — so the list offers move up / down and insert above / below
 * rather than a drag handle (which is unusable on touch and keyboard).
 */
const props = withDefaults(
  defineProps<{
    stages: Types.ProcedureStage[];
    disabled?: boolean;
  }>(),
  { disabled: false },
);

const emit = defineEmits<{ "update:stages": [stages: Types.ProcedureStage[]] }>();
const t = useResourceT();

const stages = computed(() => props.stages ?? []);

function commit(next: Types.ProcedureStage[]) {
  emit("update:stages", next);
}

function setStage(index: number, stage: Types.ProcedureStage) {
  commit(stages.value.map((current, i) => (i === index ? stage : current)));
}

function removeStage(index: number) {
  commit(stages.value.filter((_, i) => i !== index));
}

function moveStage(index: number, delta: number) {
  const target = index + delta;
  if (target < 0 || target >= stages.value.length) return;
  const next = [...stages.value];
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved);
  commit(next);
}

function insertStage(at: number) {
  const next = [...stages.value];
  next.splice(at, 0, newStage(at + 1));
  commit(next);
}
</script>

<style scoped>
.procedure-stage-executions {
  display: grid;
  gap: 12px;
  min-width: 0;
}

.procedure-stages {
  display: grid;
  gap: 12px;
  min-width: 0;
}

.procedure-add-stage {
  justify-self: start;
}
</style>
