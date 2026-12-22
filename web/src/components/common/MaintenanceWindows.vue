<script setup lang="ts">
/**
 * Maintenance windows editor (resource config).
 *
 * A window is a name plus an alerting mute decision; `DELETE` removes it.
 * Windows suppress alerts while active — the component only warns that this is
 * what they do, because the surprising part is that monitoring keeps running.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import type { MaintenanceWindow } from "./types";
import FormField from "@/ui/FormField.vue";

const props = withDefaults(
  defineProps<{
    modelValue: MaintenanceWindow[];
    disabled?: boolean;
  }>(),
  { disabled: false },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: MaintenanceWindow[]): void;
}>();

const { t } = useI18n();

const windows = computed(() => props.modelValue);

function update(index: number, patch: Partial<MaintenanceWindow>) {
  const next = windows.value.map((window, i) =>
    i === index ? { ...window, ...patch } : window,
  );
  emit("update:modelValue", next);
}

function updateDays(index: number, raw: string) {
  const days = raw
    .split(",")
    .map((part) => Number.parseInt(part.trim(), 10))
    .filter((day) => !Number.isNaN(day) && day >= 0 && day <= 6)
    .sort((a, b) => a - b);
  update(index, { days });
}

function remove(index: number) {
  emit(
    "update:modelValue",
    windows.value.filter((_, i) => i !== index),
  );
}

function add() {
  emit("update:modelValue", [
    ...windows.value,
    { name: "", days: [], hour: 0, minute: 0 },
  ]);
}

function daysValue(window: MaintenanceWindow): string {
  return (window.days ?? []).join(", ");
}
</script>

<template>
  <div class="maintenance-windows">
    <p class="ak-hint">{{ t("maintenance.hint") }}</p>

    <div
      v-for="(window, index) in windows"
      :key="index"
      class="maintenance-row"
    >
      <FormField :label="t('maintenance.name')">
        <template #default="{ id }">
          <input
            :id="id"
            class="ak-input"
            type="text"
            :value="window.name"
            :disabled="disabled"
            :placeholder="t('maintenance.namePlaceholder')"
            @input="update(index, { name: ($event.target as HTMLInputElement).value })"
          />
        </template>
      </FormField>

      <FormField
        :label="t('maintenance.days')"
        :hint="t('maintenance.daysHint')"
      >
        <template #default="{ id }">
          <input
            :id="id"
            class="ak-input ak-mono"
            type="text"
            :value="daysValue(window)"
            :disabled="disabled"
            placeholder="0, 1, 2"
            @change="updateDays(index, ($event.target as HTMLInputElement).value)"
          />
        </template>
      </FormField>

      <FormField :label="t('maintenance.hour')">
        <template #default="{ id }">
          <input
            :id="id"
            class="ak-input ak-mono"
            type="number"
            min="0"
            max="23"
            :value="window.hour"
            :disabled="disabled"
            @input="update(index, { hour: Number(($event.target as HTMLInputElement).value) })"
          />
        </template>
      </FormField>

      <FormField :label="t('maintenance.minute')">
        <template #default="{ id }">
          <input
            :id="id"
            class="ak-input ak-mono"
            type="number"
            min="0"
            max="59"
            :value="window.minute"
            :disabled="disabled"
            @input="update(index, { minute: Number(($event.target as HTMLInputElement).value) })"
          />
        </template>
      </FormField>

      <button
        class="ak-icon-btn is-danger maintenance-remove"
        type="button"
        :aria-label="t('common.remove')"
        :title="t('common.remove')"
        :disabled="disabled"
        @click="remove(index)"
      >
        <svg
          class="ak-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      </button>
    </div>

    <button class="ak-btn is-sm add-row" type="button" :disabled="disabled" @click="add">
      {{ t("maintenance.add") }}
    </button>
  </div>
</template>

<style scoped>
.maintenance-windows {
  display: grid;
  gap: 10px;
  min-width: 0;
}

.maintenance-row {
  display: grid;
  grid-template-columns: minmax(140px, 1fr) minmax(120px, 1fr) 80px 80px auto;
  align-items: end;
  gap: 8px;
  min-width: 0;
}

.maintenance-remove {
  margin-bottom: 6px;
}

.add-row {
  justify-self: start;
}

@media (max-width: 900px) {
  .maintenance-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .maintenance-remove {
    grid-column: 2;
    justify-self: end;
  }
}
</style>
