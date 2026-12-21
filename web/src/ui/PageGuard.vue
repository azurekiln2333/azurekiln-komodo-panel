<script setup lang="ts">
/**
 * Permission / data guard for a page section.
 *
 * Renders one of three states instead of the children:
 *  - `loading`: neutral spinner block;
 *  - `error`: the message in an error alert with an optional retry;
 *  - `forbidden`: a "no permission" empty state.
 *
 * Returning early here keeps the "can this user see the block at all" question
 * out of every page's template indentation.
 */
import { useI18n } from "@/i18n";

withDefaults(
  defineProps<{
    loading?: boolean;
    /** Error text; empty string means no error. */
    error?: string;
    /** User lacks the permission for this view. */
    forbidden?: boolean;
    /** Show the retry button in the error state. */
    retryable?: boolean;
    loadingLabel?: string;
    forbiddenLabel?: string;
  }>(),
  {
    loading: false,
    error: "",
    forbidden: false,
    retryable: false,
  },
);

const emit = defineEmits<{ (e: "retry"): void }>();

const { t } = useI18n();
</script>

<template>
  <div v-if="loading" class="page-guard ak-row" role="status" aria-live="polite">
    <svg
      class="icon ak-icon ak-spin"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2.5"
      stroke-linecap="round"
      aria-hidden="true"
    >
      <path d="M21 12a9 9 0 1 1-6.2-8.56" />
    </svg>
    <span class="ak-muted">{{ loadingLabel ?? t("common.loading") }}</span>
  </div>

  <div v-else-if="forbidden" class="ak-empty">
    <div class="ak-empty-icon">
      <svg
        class="icon ak-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <rect x="3" y="11" width="18" height="11" rx="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
    </div>
    <h3 class="ak-empty-title">{{ t("common.noPermission") }}</h3>
    <p>{{ forbiddenLabel ?? t("common.noPermissionHint") }}</p>
  </div>

  <div v-else-if="error" class="ak-alert is-danger" role="alert">
    <svg
      class="icon ak-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
    </svg>
    <div class="ak-grow">{{ error }}</div>
    <button v-if="retryable" class="ak-btn is-sm" type="button" @click="emit('retry')">
      {{ t("common.retry") }}
    </button>
  </div>

  <slot v-else />
</template>

<style scoped>
.page-guard {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 40px 16px;
  color: var(--ak-muted);
  font-size: 13px;
}
</style>
