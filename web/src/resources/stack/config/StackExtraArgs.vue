<script setup lang="ts">
/**
 * Editable string list (extra args, file paths, config file paths).
 *
 * Each entry is one text input; the suggestions button offers Core's common
 * values (`ListCommonStackExtraArgs`, `ListCommonStackBuildExtraArgs`) when the
 * caller asks for them.
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import { Button, IconButton } from "@/ui";

const props = withDefaults(
  defineProps<{
    fieldLabel: string;
    values: string[];
    placeholder?: string;
    disabled?: boolean;
    description?: string;
    suggestionsType?: "Stack" | "StackBuild";
  }>(),
  {
    placeholder: undefined,
    disabled: false,
    description: undefined,
    suggestionsType: undefined,
  },
);

const emit = defineEmits<{ (e: "update:values", value: string[]): void }>();

const { t } = useI18n();
const pickerOpen = ref(false);

const commonExtraArgs = useRead(
  "ListCommonStackExtraArgs",
  {},
  { enabled: computed(() => props.suggestionsType === "Stack") },
);
const commonBuildExtraArgs = useRead(
  "ListCommonStackBuildExtraArgs",
  {},
  { enabled: computed(() => props.suggestionsType === "StackBuild") },
);

const suggestions = computed(() => {
  if (props.suggestionsType === "StackBuild") {
    return commonBuildExtraArgs.data.value ?? [];
  }
  if (props.suggestionsType === "Stack") {
    return commonExtraArgs.data.value ?? [];
  }
  return [];
});

function setAt(index: number, value: string) {
  emit(
    "update:values",
    props.values.map((v, i) => (i === index ? value : v)),
  );
}

function removeAt(index: number) {
  emit(
    "update:values",
    props.values.filter((_, i) => i !== index),
  );
}

function add() {
  emit("update:values", [...props.values, ""]);
}

function addSuggestion(suggestion: string) {
  pickerOpen.value = false;
  emit("update:values", [...props.values, suggestion]);
}
</script>

<template>
  <div class="stack-list-field">
    <span class="stack-list-field__label">{{ fieldLabel }}</span>
    <p v-if="description" class="stack-list-field__desc">{{ description }}</p>

    <div v-if="values.length" class="stack-list-field__rows">
      <div v-for="(value, index) in values" :key="index" class="stack-list-field__row">
        <input
          class="ak-input ak-mono"
          type="text"
          :value="value"
          :placeholder="placeholder"
          :disabled="disabled"
          :aria-label="`${fieldLabel} ${index + 1}`"
          spellcheck="false"
          @input="setAt(index, ($event.target as HTMLInputElement).value)"
        />
        <IconButton v-if="!disabled" :label="t('common.remove')" danger @click="removeAt(index)">
          <svg class="ak-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </IconButton>
      </div>
    </div>

    <div v-if="!disabled" class="stack-list-field__actions">
      <Button size="sm" variant="ghost" @click="add">
        <template #icon-left>
          <svg class="ak-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </template>
        {{ t("stacks.config.addEntry") }}
      </Button>

      <div v-if="suggestionsType && suggestions.length" class="stack-list-field__picker">
        <Button size="sm" @click="pickerOpen = !pickerOpen">
          {{ t("stacks.config.addSuggestion") }}
        </Button>
        <div v-if="pickerOpen" class="stack-list-field__pop" role="menu">
          <button
            v-for="suggestion in suggestions"
            :key="suggestion"
            type="button"
            role="menuitem"
            class="ak-menu-item"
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
.stack-list-field {
  display: grid;
  gap: 6px;
  max-width: 640px;
  min-width: 0;
}

.stack-list-field__label {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-2);
}

.stack-list-field__desc {
  margin: 0;
  font-size: 12px;
  color: var(--muted);
  line-height: 1.55;
}

.stack-list-field__rows {
  display: grid;
  gap: 6px;
}

.stack-list-field__row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.stack-list-field__row .ak-input {
  flex: 1 1 220px;
  min-width: 0;
}

.stack-list-field__actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.stack-list-field__picker {
  position: relative;
}

.stack-list-field__pop {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  z-index: 30;
  min-width: 240px;
  max-height: 260px;
  overflow: auto;
  padding: 4px;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.14);
}
</style>
