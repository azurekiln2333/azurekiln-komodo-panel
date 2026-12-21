<script setup lang="ts">
/**
 * Organization / namespace picker for an image push target.
 *
 * Core only knows the organizations of a registry after it has credentials, so
 * the list arrives via `ListImageRegistriesFromConfig`. When Core cannot reach
 * the registry, the field falls back to free text so a build is still
 * configurable offline.
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";

const props = withDefaults(
  defineProps<{
    organizations: string[];
    selected?: string;
    disabled?: boolean;
    showLabel?: boolean;
    /** Allow typing a namespace Core did not report. */
    freeText?: boolean;
  }>(),
  { disabled: false, showLabel: false, freeText: true },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void;
}>();

const { t } = useI18n();

const useText = ref(false);

const options = computed(() => props.organizations);

const canType = computed(() => props.freeText && options.value.length === 0);

function onChange(event: Event) {
  emit("update:modelValue", (event.target as HTMLSelectElement).value);
}

const showInput = computed(() => canType.value || useText.value);
</script>

<template>
  <div class="org-selector">
    <span v-if="showLabel" class="ak-label">{{ t("organization.label") }}</span>

    <input
      v-if="showInput"
      class="ak-input ak-mono org-input"
      type="text"
      :value="selected ?? ''"
      :disabled="disabled"
      :placeholder="t('organization.placeholder')"
      :aria-label="t('organization.label')"
      autocomplete="off"
      spellcheck="false"
      @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
    />

    <select
      v-else
      class="ak-select org-select"
      :value="selected ?? ''"
      :disabled="disabled"
      :aria-label="t('organization.label')"
      @change="onChange"
    >
      <option value="">{{ t("organization.none") }}</option>
      <option v-for="org in options" :key="org" :value="org">{{ org }}</option>
    </select>

    <button
      v-if="options.length && freeText && !showInput"
      class="ak-btn is-sm is-ghost"
      type="button"
      :disabled="disabled"
      @click="useText = true"
    >
      {{ t("organization.typeCustom") }}
    </button>
  </div>
</template>

<style scoped>
.org-selector {
  display: grid;
  gap: 6px;
  min-width: 0;
}

.org-select,
.org-input {
  max-width: 240px;
}
</style>
