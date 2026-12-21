<script setup lang="ts">
/**
 * On/off switch built on the `@azurekiln/webui` `.ak-check` + `.ak-switch`
 * pair. The visible label is rendered inside the `<label>` so the whole row
 * is a hit target, while the actual checkbox stays reachable by keyboard.
 */
import { useId } from "vue";

withDefaults(
  defineProps<{
    modelValue: boolean;
    label?: string;
    disabled?: boolean;
    /** Accessible name when no visible `label` is passed. */
    ariaLabel?: string;
    /** Optional hint under the label. */
    hint?: string;
  }>(),
  { disabled: false },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: boolean): void;
  (e: "change", value: boolean): void;
}>();

const id = useId();

function onChange(event: Event) {
  const checked = (event.target as HTMLInputElement).checked;
  emit("update:modelValue", checked);
  emit("change", checked);
}
</script>

<template>
  <label class="ak-check" :for="id">
    <input
      :id="id"
      class="ak-switch"
      type="checkbox"
      :checked="modelValue"
      :disabled="disabled"
      :aria-label="ariaLabel"
      @change="onChange"
    />
    <span v-if="label || hint" class="ak-check-text">
      <span v-if="label">{{ label }}</span>
      <span v-if="hint" class="ak-hint">{{ hint }}</span>
    </span>
  </label>
</template>

<style scoped>
.ak-check-text {
  display: grid;
  min-width: 0;
  overflow-wrap: anywhere;
}

.ak-hint {
  font-weight: 400;
  font-size: 12px;
}
</style>
