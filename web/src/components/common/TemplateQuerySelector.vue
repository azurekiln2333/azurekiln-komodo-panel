<script setup lang="ts">
/**
 * Include / Exclude templates in a list query.
 *
 * Komodo's `TemplatesQueryBehavior` is `Include` | `Exclude`; the choice is a
 * per-page preference (remembered in localStorage by the page, not here) so a
 * template author and an operator can coexist on one browser profile.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";

const props = withDefaults(
  defineProps<{
    modelValue: string;
    disabled?: boolean;
    id?: string;
  }>(),
  {},
);

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void;
}>();

const { t } = useI18n();

const isExclude = computed(() => props.modelValue === "Exclude");

function onChange(event: Event) {
  emit("update:modelValue", (event.target as HTMLSelectElement).value);
}
</script>

<template>
  <label class="template-query" :for="id">
    <span class="template-query-badge" :class="{ include: !isExclude }">
      {{ isExclude ? "T̶" : "T" }}
    </span>
    <select
      :id="id"
      class="select template-query-select"
      :value="modelValue"
      :disabled="disabled"
      :aria-label="t('template.queryLabel')"
      @change="onChange"
    >
      <option value="Exclude">{{ t("template.exclude") }}</option>
      <option value="Include">{{ t("template.include") }}</option>
    </select>
  </label>
</template>

<style scoped>
.template-query {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.template-query-badge {
  display: inline-grid;
  place-items: center;
  min-width: 20px;
  height: 20px;
  padding: 0 4px;
  border-radius: var(--radius-xs);
  background: var(--panel-3);
  color: var(--muted);
  font-family: var(--mono);
  font-size: 11px;
  font-weight: 700;
}

.template-query-badge.include {
  background: var(--accent-weak);
  color: var(--accent-text);
}

.template-query-select {
  width: auto;
  min-width: 150px;
}
</style>
