<script setup lang="ts">
/**
 * Segmented control for small closed option sets (also the pill tabs used in
 * page toolbars). Generic over the option value so a `""` / enum / number all
 * keep their type at the call site.
 *
 * `items` is accepted as an alias of `options`: the login page's locale
 * switcher was written against `items`, and both names now bind.
 */
import { computed } from "vue";

export interface SegmentedOption<T extends string | number = string> {
  value: T;
  label: string;
  disabled?: boolean;
  /** Optional tooltip. */
  title?: string;
}

const props = withDefaults(
  defineProps<{
    options?: Array<SegmentedOption<string | number>>;
    modelValue: string | number;
    ariaLabel?: string;
    disabled?: boolean;
    /** Stretch buttons to fill the row. */
    full?: boolean;
    /** Compact variant for toolbar / login corner controls. */
    size?: "sm" | "md";
    /** Alias of `options` for legacy call sites. */
    items?: Array<SegmentedOption<string | number>>;
  }>(),
  { full: false, disabled: false, size: "md" },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: string | number): void;
}>();

const resolvedOptions = computed(
  () => props.options ?? props.items ?? [],
);

const classes = computed(() => [
  "ak-segmented",
  props.full ? "is-full" : "",
  props.size === "sm" ? "is-sm" : "",
]);

function select(option: SegmentedOption<string | number>) {
  if (props.disabled || option.disabled || option.value === props.modelValue) return;
  emit("update:modelValue", option.value);
}
</script>

<template>
  <div :class="classes" role="group" :aria-label="ariaLabel">
    <button
      v-for="option in resolvedOptions"
      :key="String(option.value)"
      type="button"
      :class="{ 'is-active': option.value === modelValue }"
      :aria-pressed="option.value === modelValue"
      :disabled="disabled || option.disabled"
      :title="option.title"
      @click="select(option)"
    >
      <slot :name="`icon-${option.value}`" />
      {{ option.label }}
    </button>
  </div>
</template>
