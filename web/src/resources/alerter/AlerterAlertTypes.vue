/**
 * Alert type selector for an Alerter's filter.
 *
 * Ported from `resources/alerter/config/alert-types.tsx`. Every alert
 * type an Alerter can filter on comes from `ALERT_TYPE_TARGETS`
 * (`@/lib/targets`, checked against the generated `AlertData` union);
 * `None` and `Test` are excluded. A chosen type is a removable chip.
 */
<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { ConfigItem, Pill } from "@/ui";
import { ALERT_TYPE_TARGETS, type AlertTypeName } from "@/lib/targets";
import { Types } from "@/api/komodo-client";

const props = defineProps<{
  alertTypes: Types.AlertData["type"][];
  disabled?: boolean;
}>();
const emit = defineEmits<{ "update:alertTypes": [Types.AlertData["type"][]] }>();

const { t } = useI18n();

/** Every filterable alert type (a test alert goes to the Alerter being
 *  tested whatever its filter). */
const ALL_TYPES = (Object.keys(ALERT_TYPE_TARGETS) as AlertTypeName[]).filter(
  (type) => type !== "None" && type !== "Test",
) as Types.AlertData["type"][];

const available = computed(() =>
  ALL_TYPES.filter((type) => !props.alertTypes.includes(type)),
);

function add(type: string) {
  if (!type || props.disabled) return;
  if (props.alertTypes.includes(type as Types.AlertData["type"])) return;
  emit("update:alertTypes", [...props.alertTypes, type as Types.AlertData["type"]]);
}

function remove(type: Types.AlertData["type"]) {
  if (props.disabled) return;
  emit("update:alertTypes", props.alertTypes.filter((item) => item !== type));
}

/** `ServerCpu` -> `Server Cpu`; the chip's readable label. */
function label(type: string) {
  const spaced = type.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  return t(spaced);
}

function onSelect(event: Event) {
  const select = event.target as HTMLSelectElement;
  add(select.value);
  select.value = "";
}
</script>

<template>
  <ConfigItem :label="t('Alert Types')" :description="t('Only send alerts of certain types.')">
    <div class="alert-types ak-stack-sm">
      <select
        class="ak-select alert-types__select"
        :value="''"
        :disabled="disabled"
        :aria-label="t('Add Filter')"
        @change="onSelect"
      >
        <option value="" disabled>{{ t("Add Filter") }}</option>
        <option v-for="type in available" :key="type" :value="type">{{ label(type) }}</option>
      </select>

      <div class="alert-types__pills ak-chips">
        <Pill
          v-for="type in alertTypes"
          :key="type"
          small
          :title="label(type)"
        >
          {{ label(type) }}
          <button
            v-if="!disabled"
            type="button"
            class="ak-status-close"
            :aria-label="t('Remove {type}', { type: label(type) })"
            @click="remove(type)"
          >
            ×
          </button>
        </Pill>
      </div>
    </div>
  </ConfigItem>
</template>

<style scoped>
.alert-types {
  min-width: 0;
}

.alert-types__select {
  width: 100%;
  max-width: 100%;
  min-width: 0;
}

.alert-types__pills {
  align-items: center;
  gap: 6px;
  min-width: 0;
}
</style>