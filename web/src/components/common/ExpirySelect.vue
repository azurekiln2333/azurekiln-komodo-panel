<script setup lang="ts">
/**
 * Expiry picker for API keys / signing keys.
 *
 * `ExpiryDays` in Komodo is `null` for "never" or a day count. The label text
 * is derived from the count, so a new "365 days" option needs no locale entry.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";

export type ExpiryDays = number | null;

const props = withDefaults(
  defineProps<{
    modelValue: ExpiryDays;
    /** Which choices to offer, in days; `null` renders "Never". */
    options?: ExpiryDays[];
    disabled?: boolean;
    id?: string;
    label?: string;
  }>(),
  {
    options: () => [null, 1, 7, 30, 90, 365],
    disabled: false,
  },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: ExpiryDays): void;
}>();

const { t } = useI18n();

function labelFor(days: ExpiryDays): string {
  if (days == null) return t("expiry.never");
  return t("expiry.days", { count: days });
}

const items = computed(() =>
  props.options.map((days) => ({ value: days == null ? "never" : String(days), label: labelFor(days) })),
);

function onChange(event: Event) {
  const raw = (event.target as HTMLSelectElement).value;
  emit("update:modelValue", raw === "never" ? null : Number.parseInt(raw, 10));
}
</script>

<template>
  <label class="expiry-select" :for="id">
    <span v-if="label" class="ak-label">{{ label }}</span>
    <select
      :id="id"
      class="ak-select"
      :value="modelValue == null ? 'never' : String(modelValue)"
      :disabled="disabled"
      @change="onChange"
    >
      <option v-for="item in items" :key="item.value" :value="item.value">
        {{ item.label }}
      </option>
    </select>
  </label>
</template>

<style scoped>
.expiry-select {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.expiry-select .ak-select {
  width: auto;
  min-width: 140px;
}
</style>
