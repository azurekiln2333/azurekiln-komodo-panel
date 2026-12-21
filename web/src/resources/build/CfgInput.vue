<template>
  <div v-if="label || $slots.default" class="ak-field">
    <label v-if="label" class="ak-label" :for="id">{{ label }}</label>
    <textarea
      v-if="multiline"
      :id="id"
      class="ak-textarea"
      :value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled"
      :readonly="readonly"
      :rows="rows"
      spellcheck="false"
      @input="onInput"
    />
    <input
      v-else
      :id="id"
      class="ak-input"
      :type="type"
      :value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled"
      :readonly="readonly"
      @input="onInput"
    />
    <p v-if="hint" class="ak-hint">{{ hint }}</p>
  </div>
</template>

<script setup lang="ts">
import { useId } from "vue";

/**
 * A labelled text input / textarea. The AzureKiln `FormField` is the app
 * wide one; this copy exists so the four resource folders stay importable
 * on their own and can be type-checked in isolation.
 */
withDefaults(
  defineProps<{
    modelValue?: string | number;
    label?: string;
    placeholder?: string;
    hint?: string;
    type?: string;
    disabled?: boolean;
    readonly?: boolean;
    multiline?: boolean;
    rows?: number;
  }>(),
  {
    modelValue: "",
    label: "",
    placeholder: "",
    hint: "",
    type: "text",
    disabled: false,
    readonly: false,
    multiline: false,
    rows: 6,
  },
);

const emit = defineEmits<{ "update:modelValue": [value: string] }>();
const id = useId();

function onInput(event: Event) {
  emit("update:modelValue", (event.target as HTMLInputElement).value);
}
</script>
