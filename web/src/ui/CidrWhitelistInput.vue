<script setup lang="ts">
/**
 * CIDR whitelist editor (Core login providers, API key restrictions).
 *
 * Rows are validated against a small IPv4/IPv6 CIDR check as they are typed;
 * invalid rows keep a red border and the component exposes `valid` so a
 * parent can gate its Save button. Validation is intentionally shallow —
 * Core re-validates — the point is catching a typo before the round trip.
 *
 * Controls and spacing come from `@azurekiln/webui`: `.ak-input`,
 * `.ak-icon-btn`, `.ak-btn`, `.ak-row`, `.ak-stack`, `.ak-field-error`.
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { MinusCircle, Plus } from "@/ui/ak-icons";

const props = withDefaults(
  defineProps<{
    modelValue: string[];
    disabled?: boolean;
    placeholder?: string;
  }>(),
  { disabled: false, placeholder: "10.0.0.0/8" },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: string[]): void;
}>();

const { t } = useI18n();

const touched = ref<Set<number>>(new Set());

const CIDR_V4 =
  /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\/(?:3[0-2]|[12]?\d))?$/;
/** Loose IPv6 with an optional prefix; Core does the real check. */
const CIDR_V6 = /^(?:[0-9a-f]{0,4}:){2,7}[0-9a-f]{0,4}(?:\/(?:12[0-8]|1[01]\d|\d?\d))?$/i;

function isValid(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  return CIDR_V4.test(trimmed) || CIDR_V6.test(trimmed);
}

function update(index: number, value: string) {
  const next = [...props.modelValue];
  next[index] = value;
  emit("update:modelValue", next);
}

function remove(index: number) {
  emit(
    "update:modelValue",
    props.modelValue.filter((_, i) => i !== index),
  );
}

function add() {
  emit("update:modelValue", [...props.modelValue, ""]);
}

function markTouched(index: number) {
  const next = new Set(touched.value);
  next.add(index);
  touched.value = next;
}

/** Exposed so a parent's Save button can react to invalid rows. */
const valid = computed(() => props.modelValue.every(isValid));

defineExpose({ valid, isValid });

function showError(index: number, value: string): boolean {
  return touched.value.has(index) && !isValid(value);
}
</script>

<template>
  <div class="ak-cidr-list ak-stack-sm">
    <div v-for="(row, index) in modelValue" :key="index" class="ak-row">
      <input
        class="ak-input ak-mono"
        :class="{ 'is-invalid': showError(index, row) }"
        type="text"
        :value="row"
        :placeholder="placeholder"
        :aria-label="t('common.cidrRange', { index: index + 1 })"
        :aria-invalid="showError(index, row) || undefined"
        :disabled="disabled"
        autocomplete="off"
        spellcheck="false"
        @input="update(index, ($event.target as HTMLInputElement).value)"
        @blur="markTouched(index)"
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

    <p v-if="!valid" class="ak-field-error ak-small" role="alert">
      {{ t("common.cidrInvalid") }}
    </p>

    <button class="ak-btn is-secondary is-sm" type="button" :disabled="disabled" @click="add">
      <Plus :size="14" aria-hidden="true" />
      {{ t("common.addCidr") }}
    </button>
  </div>
</template>

<style scoped>
.ak-cidr-list {
  display: grid;
  min-width: 0;
}

.ak-cidr-list > .ak-row > .ak-input {
  flex: 1;
  min-width: 0;
}

.ak-cidr-list > .ak-btn {
  justify-self: start;
}
</style>
