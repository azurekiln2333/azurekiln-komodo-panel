<script setup lang="ts">
/**
 * Neutral first-paint loader: shown while the initial auth / `GetUser`
 * check resolves, so neither the console shell nor the login form
 * flashes for a session that is about to redirect — matching
 * `azurekiln-gateway-checkin` commit `b26b397`.
 */
import { useI18n } from "@/i18n";

const { t } = useI18n();

defineProps<{
  /** Localized label under the spinner; defaults to the boot label. */
  label?: string;
}>();
</script>

<template>
  <div class="ak-boot-screen" role="status" aria-live="polite">
    <img class="boot-mark" src="/favicon.svg" alt="" aria-hidden="true" />
    <span class="boot-spinner" aria-hidden="true"></span>
    <span class="boot-label ak-muted">{{ label ?? t("boot.loading") }}</span>
  </div>
</template>

<style scoped>
.boot-mark {
  width: 56px;
  height: 56px;
  border-radius: var(--ak-radius-lg);
  display: block;
}

.boot-spinner {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 3px solid var(--ak-border);
  border-top-color: var(--ak-primary);
  animation: boot-spin 800ms linear infinite;
}

@keyframes boot-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .boot-spinner {
    animation: none;
  }
}

.boot-label {
  font-size: var(--ak-fs-sm);
  letter-spacing: 0.01em;
}
</style>
