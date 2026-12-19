<template>
  <label class="switch" :class="{ 'switch-disabled': disabled }">
    <input
      class="switch-input"
      type="checkbox"
      :checked="modelValue"
      :disabled="disabled"
      @change="onChange"
    />
    <span class="switch-track" aria-hidden="true"><span class="switch-knob" /></span>
    <span v-if="label" class="switch-label">{{ label }}</span>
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
