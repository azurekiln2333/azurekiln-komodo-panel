<script setup lang="ts">
/**
 * Toast outlet. Mounted once in `App.vue`; every call site pushes through
 * `@/lib/toast` and never renders a toast itself.
 *
 * Enter/leave comes from `<TransitionGroup name="toast-slide">` (in and out to
 * the right, `.toast-slide-move` for the remaining stack sliding up).
 */
import { useI18n } from "@/i18n";
import { dismissToast, toasts } from "@/lib/toast";
import type { ToastKind } from "@/lib/toast";

const { t } = useI18n();

const ICON_PATHS: Record<ToastKind, string> = {
  success: "m20 6-11 11-5-5",
  warning: "M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z",
  error: "M12 8v5m0 3h.01M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z",
  info: "M12 16v-5m0-4h.01M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z",
};
</script>

<template>
  <div class="toasts" aria-live="polite" aria-atomic="false">
    <TransitionGroup name="toast-slide">
      <div
        v-for="item in toasts"
        :key="item.id"
        class="toast"
        :class="item.kind"
        role="status"
      >
        <svg
          class="icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path :d="ICON_PATHS[item.kind]" />
        </svg>
        <div class="grow">{{ item.message }}</div>
        <button
          class="icon-btn"
          type="button"
          :aria-label="t('common.dismiss')"
          @click="dismissToast(item.id)"
        >
          <svg
            class="icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          >
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
/* The group needs a positioned parent so leaving toasts don't reflow. */
.toasts {
  position: fixed;
}
</style>
