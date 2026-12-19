<template>
  <CodeEditor
    :model-value="modelValue"
    :language="language"
    :read-only="readonly"
    :placeholder="placeholder"
    @update:model-value="(value: string) => emit('update:modelValue', value)"
  />
</template>

<script setup lang="ts">
import { CodeEditor } from "@/ui";

/**
 * The Monaco wrapper used by these resource configs. `CodeEditor` is the
 * shared AzureKiln component (lazy Monaco, theme-synced); this exists so
 * the four folders own one import path and stay checkable in isolation.
 */
withDefaults(
  defineProps<{
    modelValue: string;
    language?: string;
    readonly?: boolean;
    placeholder?: string;
  }>(),
  { language: "plaintext", readonly: false, placeholder: "" },
);

const emit = defineEmits<{ "update:modelValue": [value: string] }>();
</script>
