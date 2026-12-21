<script setup lang="ts">
/**
 * Shared empty-state block for the Stack pages.
 */
import { useI18n } from "@/i18n";

withDefaults(
  defineProps<{
    title?: string;
    message?: string;
  }>(),
  { title: undefined, message: undefined },
);

const { t } = useI18n();
</script>

<template>
  <div class="stack-empty">
    <svg
      class="ak-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path d="M3 7.5 12 3l9 4.5-9 4.5-9-4.5ZM3 12l9 4.5L21 12M3 16.5 12 21l9-4.5" />
    </svg>
    <strong>{{ title ?? t("stacks.table.empty") }}</strong>
    <span v-if="message">{{ message }}</span>
  </div>
</template>

<style scoped>
.stack-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 28px 16px;
  text-align: center;
  color: var(--muted);
  border: 1px dashed var(--border);
  border-radius: var(--radius);
  background: var(--panel-2);
}
.stack-empty .ak-icon {
  width: 24px;
  height: 24px;
  color: var(--faint);
  margin-bottom: 4px;
}
.stack-empty strong {
  color: var(--text-2);
  font-weight: 600;
}
</style>
