<script setup lang="ts">
/**
 * Maintenance windows for a Server: Core's `MaintenanceWindow[]`, edited in
 * place.
 *
 * The shared `@/components/common/MaintenanceWindows.vue` models an older,
 * slimmer window (`{ name, days, hour, minute }`) which does not match
 * Core's `MaintenanceWindow` (`schedule_type`, `duration_minutes`,
 * `enabled`, …), and its labels live under a `maintenance.*` namespace this
 * build's dictionaries do not carry. Rather than route a Server's windows
 * through a shape they do not have, this editor edits Core's type directly
 * and labels itself from keys that exist.
 */
import { computed } from "vue";
import { Plus, Trash2 } from "@/ui/ak-icons";
import { Types } from "@/api/komodo-client";
import { Button, FormField, IconBtn, Switch } from "@/ui";
import { useI18n } from "@/i18n";

const props = withDefaults(
  defineProps<{
    modelValue: Types.MaintenanceWindow[];
    disabled?: boolean;
  }>(),
  { disabled: false },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: Types.MaintenanceWindow[]): void;
}>();

const { t } = useI18n();

const windows = computed(() => props.modelValue ?? []);

const WEEKDAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

const SCHEDULE_TYPES = [
  Types.MaintenanceScheduleType.Daily,
  Types.MaintenanceScheduleType.Weekly,
  Types.MaintenanceScheduleType.OneTime,
] as const;

/** Core's enum values, shown as-is: they are already upper-camel words. */
const scheduleOptions = SCHEDULE_TYPES.map((type) => ({
  value: type,
  label: type,
}));

function update(index: number, patch: Partial<Types.MaintenanceWindow>) {
  emit(
    "update:modelValue",
    windows.value.map((window, i) =>
      i === index ? { ...window, ...patch } : window,
    ),
  );
}

function add() {
  emit("update:modelValue", [
    ...windows.value,
    {
      name: "",
      schedule_type: Types.MaintenanceScheduleType.Daily,
      hour: 0,
      minute: 0,
      duration_minutes: 60,
      enabled: true,
    } satisfies Types.MaintenanceWindow,
  ]);
}

function remove(index: number) {
  emit(
    "update:modelValue",
    windows.value.filter((_, i) => i !== index),
  );
}
</script>

<template>
  <div class="mw">
    <p class="mw-hint">{{ t("common.description") }}</p>

    <div v-for="(window, index) in windows" :key="index" class="mw-row">
      <FormField v-slot="{ id }" :label="t('common.name')">
        <input
          :id="id"
          class="ak-input"
          type="text"
          :value="window.name"
          :disabled="disabled"
          placeholder="maintenance"
          @input="update(index, { name: ($event.target as HTMLInputElement).value })"
        />
      </FormField>

      <FormField v-slot="{ id }" :label="t('common.type')">
        <select
          :id="id"
          class="ak-select"
          :value="window.schedule_type ?? Types.MaintenanceScheduleType.Daily"
          :disabled="disabled"
          @change="
            update(index, {
              schedule_type: ($event.target as HTMLSelectElement)
                .value as Types.MaintenanceScheduleType,
            })
          "
        >
          <option v-for="option in scheduleOptions" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
      </FormField>

      <FormField
        v-if="window.schedule_type === Types.MaintenanceScheduleType.Weekly"
        v-slot="{ id }"
        :label="t('common.time')"
      >
        <select
          :id="id"
          class="ak-select"
          :value="window.day_of_week ?? 'Monday'"
          :disabled="disabled"
          @change="update(index, { day_of_week: ($event.target as HTMLSelectElement).value })"
        >
          <option v-for="day in WEEKDAYS" :key="day" :value="day">{{ day }}</option>
        </select>
      </FormField>

      <FormField
        v-if="window.schedule_type === Types.MaintenanceScheduleType.OneTime"
        v-slot="{ id }"
        :label="t('common.created')"
      >
        <input
          :id="id"
          class="ak-input ak-mono"
          type="date"
          :value="window.date ?? ''"
          :disabled="disabled"
          @input="update(index, { date: ($event.target as HTMLInputElement).value })"
        />
      </FormField>

      <FormField v-slot="{ id }" :label="t('stats.historical')" inline>
        <input
          :id="id"
          class="ak-input ak-mono num"
          type="number"
          min="0"
          max="23"
          :aria-label="`${t('common.time')} (h)`"
          :value="window.hour ?? 0"
          :disabled="disabled"
          @input="update(index, { hour: Number(($event.target as HTMLInputElement).value) })"
        />
      </FormField>

      <FormField v-slot="{ id }" :label="t('common.time')" inline>
        <input
          :id="id"
          class="ak-input ak-mono num"
          type="number"
          min="0"
          max="59"
          :aria-label="`${t('common.time')} (m)`"
          :value="window.minute ?? 0"
          :disabled="disabled"
          @input="update(index, { minute: Number(($event.target as HTMLInputElement).value) })"
        />
      </FormField>

      <FormField v-slot="{ id }" :label="t('updates.duration')" inline>
        <input
          :id="id"
          class="ak-input ak-mono num"
          type="number"
          min="1"
          :value="window.duration_minutes"
          :disabled="disabled"
          @input="
            update(index, {
              duration_minutes: Number(($event.target as HTMLInputElement).value),
            })
          "
        />
      </FormField>

      <FormField :label="t('common.enabled')" inline>
        <Switch
          :model-value="window.enabled"
          :disabled="disabled"
          :aria-label="t('common.enabled')"
          @update:model-value="update(index, { enabled: $event })"
        />
      </FormField>

      <IconBtn
        :label="t('common.remove')"
        size="sm"
        danger
        :disabled="disabled"
        @click="remove(index)"
      >
        <Trash2 :size="13" />
      </IconBtn>
    </div>

    <Button :disabled="disabled" size="sm" @click="add">
      <template #icon-left><Plus :size="13" /></template>
      {{ t("common.add") }}
    </Button>
  </div>
</template>

<style scoped>
.mw {
  display: grid;
  gap: 10px;
}

.mw-hint {
  margin: 0;
  color: var(--muted);
  font-size: 12px;
}

.mw-row {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 8px;
  padding: 10px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
}

.num {
  width: 76px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
</style>
