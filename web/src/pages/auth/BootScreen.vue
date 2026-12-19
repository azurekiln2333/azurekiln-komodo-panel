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
  <div class="boot-screen" role="status" aria-live="polite">
    <img class="boot-mark" src="/favicon.svg" alt="" aria-hidden="true" />
    <span class="boot-spinner" aria-hidden="true"></span>
    <span class="boot-label">{{ label ?? t("boot.loading") }}</span>
  </div>
</template>

<style scoped>
.boot-screen {
  position: fixed;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  background: var(--bg);
  color: var(--muted);
  z-index: 1000;
}

.boot-mark {
  width: 56px;
  height: 56px;
  border-radius: 14px;
  display: block;
}

.boot-spinner {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 3px solid var(--border);
  border-top-color: var(--accent);
  animation: boot-spin 800ms linear infinite;
}

.boot-label {
  font-size: 0.875rem;
  letter-spacing: 0.01em;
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
</style>
