<script setup lang="ts">
/**
 * Labelled form control wrapper: label, optional description/hint, the
 * control itself, and an error line. Built on `@azurekiln/webui`'s
 * `.ak-field` / `.ak-label` / `.ak-hint` / `.ak-field-error`.
 *
 * The `for` target is generated when `id` is omitted, so callers can nest any
 * control and still get a clickable label.
 */
import { computed, useId } from "vue";

const props = withDefaults(
  defineProps<{
    label?: string;
    /** Helper copy under the control. */
    hint?: string;
    /** Replaces the hint and turns the control border red. */
    error?: string;
    required?: boolean;
    /** Element id to bind the label to. */
    id?: string;
    /** Stretch the control full width (default) or hug content. */
    inline?: boolean;
  }>(),
  { required: false, inline: false },
);

const generatedId = useId();
const controlId = computed(() => props.id ?? `field-${generatedId}`);
</script>

<template>
  <div class="ak-field" :class="{ 'is-inline': inline }">
    <label v-if="label" class="ak-label" :for="controlId">
      {{ label }}
      <span v-if="required" class="ak-required" aria-hidden="true">*</span>
    </label>

    <slot :id="controlId" :invalid="!!error" />

    <p v-if="error" class="ak-field-error" role="alert">{{ error }}</p>
    <p v-else-if="hint" class="ak-hint">{{ hint }}</p>
  </div>
</template>

<style scoped>
.ak-field.is-inline {
  justify-items: start;
}

.ak-required {
  color: var(--ak-danger);
  margin-left: 2px;
}
</style>
