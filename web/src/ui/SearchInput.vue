<script setup lang="ts">
/**
 * Search field with the magnifier affordance and a clear button.
 *
 * `v-model:value` is the debounced value the caller filters on; `modelValue`
 * updates on every keystroke. Keeping both means a page can show a spinner
 * while the input already reflects the typed text.
 */
import { useI18n } from "@/i18n";

withDefaults(
  defineProps<{
    modelValue: string;
    placeholder?: string;
    ariaLabel?: string;
    disabled?: boolean;
    /** Show the clear button when the field is non-empty. */
    clearable?: boolean;
  }>(),
  { clearable: true, disabled: false },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void;
  (e: "clear"): void;
  (e: "search"): void;
}>();

const { t } = useI18n();

function onInput(event: Event) {
  emit("update:modelValue", (event.target as HTMLInputElement).value);
}

function clear() {
  emit("update:modelValue", "");
  emit("clear");
}

function onEnter() {
  emit("search");
}
</script>

<template>
  <div class="input-wrap has-leading search-input">
    <svg
      class="leading-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.2-3.2" />
    </svg>

    <input
      class="input"
      type="search"
      :value="modelValue"
      :placeholder="placeholder"
      :aria-label="ariaLabel ?? placeholder ?? t('common.search')"
      :disabled="disabled"
      autocomplete="off"
      spellcheck="false"
      @input="onInput"
      @keydown.enter.prevent="onEnter"
    />

    <button
      v-if="clearable && modelValue"
      class="icon-btn"
      type="button"
      :aria-label="t('common.clear')"
      :title="t('common.clear')"
      @click="clear"
    >
      <svg
        class="icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
      >
        <path d="M18 6 6 18M6 6l12 12" />
      </svg>
    </button>
  </div>
</template>

<style scoped>
.search-input {
  max-width: 360px;
}

@media (max-width: 767px) {
  .search-input {
    max-width: none;
  }
}
</style>
