<script setup lang="ts">
/**
 * The `links` field of a resource config: the quick links shown in the
 * resource header.
 *
 * Every resource with links (Server, Stack, Deployment, Build, Repo) shares
 * this one copy, so the header link list and the config field can never drift.
 * The value is a plain `string[]` — order is display order, and an empty entry
 * is a row the operator has added but not filled in yet.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import ConfigItem from "@/ui/ConfigItem.vue";
import InputList from "@/ui/InputList.vue";

const props = withDefaults(
  defineProps<{
    modelValue: string[];
    disabled?: boolean;
    /** Override the row label (defaults to "Links"). */
    label?: string;
    /** Override the description under the label. */
    description?: string;
    /** Label for the add-row button. */
    addLabel?: string;
    placeholder?: string;
    /** Render the rows in monospace (urls read better). */
    mono?: boolean;
  }>(),
  { disabled: false, mono: true },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: string[]): void;
  /**
   * Config-group style change event: the caller can merge `{ links }` into a
   * draft the same way it merges any other partial config update.
   */
  (e: "update", value: { links: string[] }): void;
}>();

const { t } = useI18n();

const links = computed(() => props.modelValue ?? []);

function onChange(value: string[]) {
  emit("update:modelValue", value);
  emit("update", { links: value });
}
</script>

<template>
  <ConfigItem
    :label="label ?? t('links.label')"
    :description="description ?? t('links.description')"
  >
    <InputList
      :model-value="links"
      :placeholder="placeholder ?? t('links.placeholder')"
      :add-label="addLabel ?? t('links.add')"
      :mono="mono"
      :disabled="disabled"
      @update:model-value="onChange"
    />
  </ConfigItem>
</template>
