<script setup lang="ts">
/**
 * Editable list of strings (links, extra args, env names, ...).
 *
 * The value is an immutable array: every change emits a fresh array so the
 * parent's `v-model` stays a plain comparison, and an empty trailing row is
 * only materialised on "Add".
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";

const props = withDefaults(
  defineProps<{
    modelValue: string[];
    /** Placeholder inside each row. */
    placeholder?: string;
    /** Label for the add-row button. */
    addLabel?: string;
    disableAdd?: boolean;
    disabled?: boolean;
    /** Render rows in monospace (commands, args). */
    mono?: boolean;
    /** Per-row placeholder index-aware. */
    rowPlaceholder?: (index: number) => string;
  }>(),
  {
    disabled: false,
    disableAdd: false,
    mono: false,
  },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: string[]): void;
}>();

const { t } = useI18n();

const rows = computed(() => props.modelValue);

function update(index: number, value: string) {
  const next = [...rows.value];
  next[index] = value;
  emit("update:modelValue", next);
}

function remove(index: number) {
  emit(
    "update:modelValue",
    rows.value.filter((_, i) => i !== index),
  );
}

function add() {
  emit("update:modelValue", [...rows.value, ""]);
}
</script>

<template>
  <div class="input-list">
    <div v-for="(row, index) in rows" :key="index" class="input-list-row">
      <input
        class="input"
        :class="{ mono }"
        type="text"
        :value="row"
        :placeholder="rowPlaceholder ? rowPlaceholder(index) : placeholder"
        :aria-label="placeholder ?? t('common.item', { index: index + 1 })"
        :disabled="disabled"
        autocomplete="off"
        spellcheck="false"
        @input="update(index, ($event.target as HTMLInputElement).value)"
      />
      <button
        class="icon-btn danger"
        type="button"
        :aria-label="t('common.remove')"
        :title="t('common.remove')"
        :disabled="disabled"
        @click="remove(index)"
      >
        <svg
          class="icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
        >
          <path d="M5 12h14" />
        </svg>
      </button>
    </div>

    <button
      class="btn sm add-row"
      type="button"
      :disabled="disabled || disableAdd"
      @click="add"
    >
      <svg
        class="icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
      >
        <path d="M12 5v14M5 12h14" />
      </svg>
      {{ addLabel ?? t("common.add") }}
    </button>
  </div>
</template>

<style scoped>
.input-list {
  display: grid;
  gap: 6px;
  min-width: 0;
}

.input-list-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.input-list-row .input {
  flex: 1;
  min-width: 0;
}

.add-row {
  justify-self: start;
}
</style>
