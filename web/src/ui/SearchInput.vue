<script setup lang="ts">
/**
 * Search field with the magnifier affordance and a clear button. Built on
 * `@azurekiln/webui`'s `.ak-search` / `.ak-search-icon` / `.ak-input`.
 *
 * `v-model:value` is the debounced value the caller filters on; `modelValue`
 * updates on every keystroke. Keeping both means a page can show a spinner
 * while the input already reflects the typed text.
 */
import { useI18n } from "@/i18n";
import { Search, X } from "@/ui/ak-icons";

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
  <div class="ak-search ak-search-input">
    <Search class="ak-search-icon" :size="16" aria-hidden="true" />

    <input
      class="ak-input"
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
      class="ak-icon-btn is-sm"
      type="button"
      :aria-label="t('common.clear')"
      :title="t('common.clear')"
      @click="clear"
    >
      <X :size="14" aria-hidden="true" />
    </button>
  </div>
</template>

<style scoped>
.ak-search-input {
  max-width: 360px;
}

@media (max-width: 767px) {
  .ak-search-input {
    max-width: none;
  }
}
</style>
