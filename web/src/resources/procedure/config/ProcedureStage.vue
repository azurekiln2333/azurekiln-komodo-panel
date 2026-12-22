<template>
  <div class="procedure-stage">
    <header class="procedure-stage-head">
      <input
        class="ak-input procedure-stage-name"
        type="text"
        :value="stage.name"
        :aria-label="t('resources.procedure.stageName')"
        :disabled="disabled"
        @input="onNameInput"
      />
      <Switch
        :model-value="stage.enabled"
        :label="t('resources.procedure.stageEnabled')"
        :disabled="disabled"
        @update:model-value="(v: boolean) => set({ enabled: v })"
      />
      <div class="procedure-stage-menu">
        <button
          type="button"
          class="ak-btn is-ghost"
          :aria-label="t('resources.procedure.stageMenu')"
          :aria-expanded="menuOpen"
          :disabled="disabled"
          @click="menuOpen = !menuOpen"
        >
          ⋯
        </button>
        <div v-if="menuOpen" class="procedure-stage-menu-list" role="menu">
          <button
            v-if="!disabled"
            type="button"
            class="ak-btn is-ghost"
            role="menuitem"
            @click="run(() => emit('moveUp'))"
          >
            ↑ {{ t("resources.procedure.moveUp") }}
          </button>
          <button
            v-if="!disabled"
            type="button"
            class="ak-btn is-ghost"
            role="menuitem"
            @click="run(() => emit('moveDown'))"
          >
            ↓ {{ t("resources.procedure.moveDown") }}
          </button>
          <button
            v-if="!disabled"
            type="button"
            class="ak-btn is-ghost"
            role="menuitem"
            @click="run(() => emit('insertAbove'))"
          >
            ⇧+ {{ t("resources.procedure.insertAbove") }}
          </button>
          <button
            v-if="!disabled"
            type="button"
            class="ak-btn is-ghost"
            role="menuitem"
            @click="run(() => emit('insertBelow'))"
          >
            ⇩+ {{ t("resources.procedure.insertBelow") }}
          </button>
          <button
            v-if="!disabled"
            type="button"
            class="ak-btn is-ghost ak-text-danger"
            role="menuitem"
            @click="run(() => emit('remove'))"
          >
            <X :size="14" aria-hidden="true" /> {{ t("resources.procedure.removeStage") }}
          </button>
        </div>
      </div>
    </header>

    <div class="procedure-stage-execs ak-table-scroll">
      <table class="ak-table procedure-stage-table">
      <thead>
        <tr>
          <th>{{ t("resources.procedure.execution") }}</th>
          <th>{{ t("resources.procedure.target") }}</th>
          <th>{{ t("resources.common.enabled") }}</th>
          <th>{{ t("resources.procedure.addRemove") }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(item, index) in executions" :key="index">
          <td>
            <ExecutionSelector
              :type="item.execution.type"
              :disabled="disabled"
              @select="(next: string) => setType(index, next)"
            />
          </td>
          <td>
            <ExecutionEditor
              :type="item.execution.type"
              :params="asRecord(item.execution.params)"
              :disabled="disabled"
              :set-params="(params: Record<string, unknown>) => setParams(index, params)"
            />
          </td>
          <td>
            <Switch
              :model-value="item.enabled"
              :aria-label="t('resources.procedure.execution')"
              :disabled="disabled"
              @update:model-value="(v: boolean) => setEnabled(index, v)"
            />
          </td>
          <td>
            <div class="procedure-stage-exec-actions">
              <button
                type="button"
                class="ak-btn is-ghost"
                :aria-label="t('resources.procedure.addExecBelow')"
                :disabled="disabled"
                @click="addBelow(index)"
              >
                +
              </button>
              <button
                type="button"
                class="ak-btn is-ghost"
                :aria-label="t('resources.procedure.removeExec')"
                :disabled="disabled"
                @click="removeAt(index)"
              >
                <X :size="14" aria-hidden="true" />
              </button>
            </div>
          </td>
        </tr>
      </tbody>
      </table>
    </div>

    <button
      v-if="!executions.length && !disabled"
      type="button"
      class="ak-btn is-ghost"
      @click="addBelow(-1)"
    >
      + {{ t("resources.procedure.addExecution") }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from "vue";
import { X } from "@/ui/ak-icons";
import type { Types } from "@/api/komodo-client";
import { Switch } from "@/ui";
import { defaultEnabledExecution } from "../procedure-lib";
import { useResourceT } from "../resource-kit";
import { defaultExecutionParams } from "./execution-types";
import ExecutionEditor from "./ExecutionEditor.vue";
import ExecutionSelector from "./ExecutionSelector.vue";

/**
 * One stage of a Procedure: its name, the enabled switch, the stage menu
 * (move up / down, insert above / below, remove) and the table of its
 * executions. The executions of a stage run in parallel; the stages
 * themselves run in sequence.
 */
const props = withDefaults(
  defineProps<{
    stage: Types.ProcedureStage;
    disabled?: boolean;
    canMoveUp?: boolean;
    canMoveDown?: boolean;
  }>(),
  { disabled: false, canMoveUp: false, canMoveDown: false },
);

const emit = defineEmits<{
  update: [stage: Types.ProcedureStage];
  remove: [];
  moveUp: [];
  moveDown: [];
  insertAbove: [];
  insertBelow: [];
}>();

const t = useResourceT();
const menuOpen = ref(false);

const executions = computed<Types.EnabledExecution[]>(
  () => props.stage.executions ?? [],
);

function onDocumentPointerDown(event: PointerEvent) {
  if (!(event.target as HTMLElement | null)?.closest(".procedure-stage-menu")) {
    menuOpen.value = false;
  }
}

document.addEventListener("pointerdown", onDocumentPointerDown);
onBeforeUnmount(() =>
  document.removeEventListener("pointerdown", onDocumentPointerDown),
);

function set(patch: Partial<Types.ProcedureStage>) {
  emit("update", { ...props.stage, ...patch });
}

function setExecutions(next: Types.EnabledExecution[]) {
  set({ executions: next });
}

function asRecord(params: unknown): Record<string, unknown> {
  return (params ?? {}) as Record<string, unknown>;
}

function onNameInput(event: Event) {
  set({ name: (event.target as HTMLInputElement).value });
}

function setType(index: number, type: string) {
  setExecutions(
    executions.value.map((item, i) =>
      i === index
        ? {
            ...item,
            execution: {
              type,
              params: defaultExecutionParams(type as Types.Execution["type"]),
            } as Types.Execution,
          }
        : item,
    ),
  );
}

function setParams(index: number, params: Record<string, unknown>) {
  setExecutions(
    executions.value.map((item, i) =>
      i === index
        ? {
            ...item,
            execution: {
              ...item.execution,
              params,
            } as Types.Execution,
          }
        : item,
    ),
  );
}

function setEnabled(index: number, enabled: boolean) {
  setExecutions(
    executions.value.map((item, i) =>
      i === index ? { ...item, enabled } : item,
    ),
  );
}

function addBelow(index: number) {
  setExecutions([
    ...executions.value.slice(0, index + 1),
    defaultEnabledExecution(),
    ...executions.value.slice(index + 1),
  ]);
}

function removeAt(index: number) {
  setExecutions(executions.value.filter((_, i) => i !== index));
}

function run(action: () => void) {
  menuOpen.value = false;
  action();
}
</script>

<style scoped>
.procedure-stage {
  display: grid;
  gap: 12px;
  min-width: 0;
  padding: 12px;
  border: 1px solid var(--ak-border);
  border-radius: var(--ak-radius-md);
  background: var(--ak-surface);
}

.procedure-stage-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.procedure-stage-name {
  flex: 1 1 200px;
  min-width: 0;
}

.procedure-stage-menu {
  position: relative;
  flex: none;
  margin-left: auto;
}

.procedure-stage-menu-list {
  position: absolute;
  right: 0;
  top: calc(100% + 4px);
  z-index: 20;
  display: grid;
  gap: 2px;
  min-width: 180px;
  padding: 6px;
  border: 1px solid var(--ak-border);
  border-radius: var(--ak-radius-md);
  background: var(--ak-surface);
  box-shadow: var(--ak-shadow-lg, 0 12px 28px rgb(15 23 42 / 16%));
}

.procedure-stage-menu-list .ak-btn {
  justify-content: flex-start;
}

.procedure-stage-execs {
  min-width: 0;
  overflow-x: auto;
}

.procedure-stage-table {
  min-width: 640px;
}

.procedure-stage-exec-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}
</style>
