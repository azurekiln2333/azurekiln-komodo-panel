<script setup lang="ts">
/**
 * Editable list of extra args for a resource config (`extra_args`).
 *
 * The config pages (`BuildConfig`, `DeploymentConfig`, ...) bind it as
 *   <ExtraArgs type="Build" :values="extraArgs" :disabled="disabled"
 *     @update="(v: string[]) => set({ extra_args: v })" />
 * so the component keeps a full `string[]` value: inline add / edit / remove
 * plus a picker for Core's curated common args (`ListCommon*ExtraArgs`).
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";

type ExtraArgsType = "Deployment" | "Build" | "Stack" | "StackBuild";

const props = withDefaults(
  defineProps<{
    type: ExtraArgsType;
    values?: string[];
    disabled?: boolean;
    placeholder?: string;
  }>(),
  {
    values: () => [],
    disabled: false,
    placeholder: "--extra-arg=value",
  },
);

const emit = defineEmits<{
  (e: "update", value: string[]): void;
  (e: "update:values", value: string[]): void;
}>();

const { t } = useI18n();

/** The current rows, always a fresh array on change. */
const rows = computed<string[]>(() =>
  Array.isArray(props.values) ? props.values : [],
);

/**
 * Core's curated common args, one literal `useRead` per kind so the RPCs stay
 * statically visible to the type checker.
 */
const deploymentArgs = useRead(
  "ListCommonDeploymentExtraArgs",
  {},
  { enabled: computed(() => props.type === "Deployment") },
);
const buildArgs = useRead("ListCommonBuildExtraArgs", {}, {
  enabled: computed(() => props.type === "Build"),
});
const stackArgs = useRead("ListCommonStackExtraArgs", {}, {
  enabled: computed(() => props.type === "Stack"),
});
const stackBuildArgs = useRead("ListCommonStackBuildExtraArgs", {}, {
  enabled: computed(() => props.type === "StackBuild"),
});

const suggestions = computed<string[]>(() => {
  const raw = (() => {
    switch (props.type) {
      case "Deployment":
        return deploymentArgs.data.value;
      case "Build":
        return buildArgs.data.value;
      case "Stack":
        return stackArgs.data.value;
      case "StackBuild":
        return stackBuildArgs.data.value;
      default:
        return undefined;
    }
  })();
  return Array.isArray(raw)
    ? raw.filter((row): row is string => typeof row === "string")
    : [];
});

const pickerOpen = ref(false);

function commit(next: string[]) {
  emit("update", next);
  emit("update:values", next);
}

function setAt(index: number, value: string) {
  commit(rows.value.map((row, i) => (i === index ? value : row)));
}

function removeAt(index: number) {
  commit(rows.value.filter((_, i) => i !== index));
}

function add() {
  if (props.disabled) return;
  commit([...rows.value, ""]);
}

function addSuggestion(suggestion: string) {
  pickerOpen.value = false;
  if (props.disabled) return;
  commit([...rows.value, suggestion]);
}
</script>

<template>
  <div class="extra-args">
    <div v-if="rows.length" class="extra-args__rows">
      <div
        v-for="(row, index) in rows"
        :key="index"
        class="extra-args__row"
      >
        <input
          class="ak-input ak-mono"
          type="text"
          :value="row"
          :placeholder="placeholder"
          :disabled="disabled"
          :aria-label="t('common.item', { index: index + 1 })"
          autocomplete="off"
          spellcheck="false"
          @input="setAt(index, ($event.target as HTMLInputElement).value)"
        />
        <button
          v-if="!disabled"
          class="ak-icon-btn is-danger"
          type="button"
          :aria-label="t('common.remove')"
          :title="t('common.remove')"
          @click="removeAt(index)"
        >
          <svg
            class="ak-icon ak-icon-sm"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            aria-hidden="true"
          >
            <path d="M5 12h14" />
          </svg>
        </button>
      </div>
    </div>

    <div v-if="!disabled" class="extra-args__actions">
      <button class="ak-btn is-sm add-arg-btn" type="button" @click="add">
        <svg
          class="ak-icon ak-icon-sm"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
        {{ t("extraArgs.add") }}
      </button>

      <div v-if="suggestions.length" class="extra-args__picker">
        <button
          class="ak-btn is-sm"
          type="button"
          aria-haspopup="listbox"
          :aria-expanded="pickerOpen"
          @click="pickerOpen = !pickerOpen"
        >
          {{ t("common.add") }}
        </button>
        <div v-if="pickerOpen" class="arg-pop" role="listbox">
          <button
            v-for="suggestion in suggestions"
            :key="suggestion"
            class="arg-option"
            type="button"
            role="option"
            :aria-selected="false"
            @click="addSuggestion(suggestion)"
          >
            {{ suggestion }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.extra-args {
  display: grid;
  gap: 6px;
  min-width: 0;
  max-width: 640px;
}

.extra-args__rows {
  display: grid;
  gap: 6px;
}

.extra-args__row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

/* The picker and the add button may run past a narrow config column. */
.add-arg-btn {
  min-width: 0;
  max-width: 100%;
}

.extra-args__row .ak-input {
  flex: 1;
  min-width: 0;
}

.extra-args__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.extra-args__picker {
  position: relative;
}

.arg-pop {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  z-index: 40;
  min-width: 240px;
  max-height: 260px;
  overflow-y: auto;
  padding: 6px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius);
  background: var(--panel);
  box-shadow: var(--shadow-pop);
}

.arg-option {
  display: block;
  width: 100%;
  padding: 7px 9px;
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: inherit;
  font-family: var(--mono);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}

.arg-option:hover,
.arg-option:focus-visible {
  background: var(--hover);
  outline: none;
}
</style>
