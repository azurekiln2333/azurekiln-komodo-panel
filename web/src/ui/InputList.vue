<script setup lang="ts">
/**
 * Editable list of strings (links, extra args, env names, ...).
 *
 * The value is an immutable array: every change emits a fresh array so the
 * parent's `v-model` stays a plain comparison, and an empty trailing row is
 * only materialised on "Add".
 *
 * Controls and spacing come from `@azurekiln/webui`: `.ak-input`,
 * `.ak-icon-btn`, `.ak-btn`, `.ak-row`, `.ak-stack`.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { MinusCircle, Plus } from "@/ui/ak-icons";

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
  <div class="ak-input-list ak-stack-sm">
    <div v-for="(row, index) in rows" :key="index" class="ak-row">
      <input
        class="ak-input"
        :class="{ 'ak-mono': mono }"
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
        class="ak-icon-btn is-danger is-sm"
        type="button"
        :aria-label="t('common.remove')"
        :title="t('common.remove')"
        :disabled="disabled"
        @click="remove(index)"
      >
        <MinusCircle :size="14" aria-hidden="true" />
      </button>
    </div>

    <button
      class="ak-btn is-secondary is-sm"
      type="button"
      :disabled="disabled || disableAdd"
      @click="add"
    >
      <Plus :size="14" aria-hidden="true" />
      {{ addLabel ?? t("common.add") }}
    </button>
  </div>
</template>

<style scoped>
.ak-input-list {
  display: grid;
  min-width: 0;
}

.ak-input-list > .ak-row > .ak-input {
  flex: 1;
  min-width: 0;
}

.ak-input-list > .ak-btn {
  justify-self: start;
}
</style>
