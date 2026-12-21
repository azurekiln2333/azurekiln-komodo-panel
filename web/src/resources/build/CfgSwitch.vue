<template>
  <label class="ak-check">
    <input
      class="ak-switch"
      type="checkbox"
      :checked="modelValue"
      :disabled="disabled"
      @change="onChange"
    />
    <span v-if="label" class="ak-switch-text">{{ label }}</span>
  </label>
</template>

<script setup lang="ts">
/** A labelled toggle, used for every boolean config field. */
withDefaults(
  defineProps<{
    modelValue: boolean;
    label?: string;
    disabled?: boolean;
  }>(),
  { label: "", disabled: false },
);

const emit = defineEmits<{ "update:modelValue": [value: boolean] }>();

function onChange(event: Event) {
  emit("update:modelValue", (event.target as HTMLInputElement).checked);
}
</script>
