<script setup lang="ts">
/**
 * The Stack's quick links (`links`): the URLs shown under the resource header.
 */
import { useI18n } from "@/i18n";
import { Button, IconButton } from "@/ui";

const props = withDefaults(
  defineProps<{
    values: string[];
    disabled?: boolean;
  }>(),
  { disabled: false },
);

const emit = defineEmits<{ (e: "update:values", value: string[]): void }>();

const { t } = useI18n();

function setAt(index: number, value: string) {
  emit(
    "update:values",
    props.values.map((v, i) => (i === index ? value : v)),
  );
}

function removeAt(index: number) {
  emit(
    "update:values",
    props.values.filter((_, i) => i !== index),
  );
}

function add() {
  emit("update:values", [...props.values, ""]);
}
</script>

<template>
  <div class="stack-links">
    <p class="ak-small ak-muted">{{ t("stacks.config.linksHint") }}</p>

    <div v-if="values.length" class="stack-links__rows">
      <div v-for="(value, index) in values" :key="index" class="stack-links__row">
        <input
          class="ak-input ak-mono"
          type="url"
          :value="value"
          placeholder="https://"
          :disabled="disabled"
          :aria-label="`${t('stacks.config.links')} ${index + 1}`"
          spellcheck="false"
          @input="setAt(index, ($event.target as HTMLInputElement).value)"
        />
        <IconButton v-if="!disabled" :label="t('common.remove')" danger @click="removeAt(index)">
          <svg class="ak-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </IconButton>
      </div>
    </div>

    <Button v-if="!disabled" size="sm" variant="ghost" @click="add">
      <template #icon-left>
        <svg class="ak-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </template>
      {{ t("stacks.config.addLink") }}
    </Button>
  </div>
</template>

<style scoped>
.stack-links {
  display: grid;
  gap: 8px;
  max-width: 640px;
  min-width: 0;
}

.stack-links__rows {
  display: grid;
  gap: 6px;
}

.stack-links__row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.stack-links__row .ak-input {
  flex: 1 1 220px;
  min-width: 0;
}
</style>
