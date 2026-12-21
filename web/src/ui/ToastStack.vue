<script setup lang="ts">
/**
 * Toast outlet. Mounted once in `App.vue`; every call site pushes through
 * `@/lib/toast` and never renders a toast itself.
 *
 * Markup and motion come from `@azurekiln/webui`: `.ak-toasts`, `.ak-toast`
 * with `is-success` / `is-warning` / `is-danger` / `is-info`, and the
 * `ak-toast-slide` TransitionGroup.
 */
import { useI18n } from "@/i18n";
import { dismissToast, toasts } from "@/lib/toast";
import type { ToastKind } from "@/lib/toast";
import { CheckCircle2, CircleAlert, Info, TriangleAlert, X } from "@/ui/ak-icons";

const { t } = useI18n();

const KIND_CLASS: Record<ToastKind, string> = {
  success: "is-success",
  warning: "is-warning",
  error: "is-danger",
  info: "is-info",
};

const KIND_ICON = {
  success: CheckCircle2,
  warning: TriangleAlert,
  error: CircleAlert,
  info: Info,
} as const;
</script>

<template>
  <div class="ak-toasts" aria-live="polite" aria-atomic="false">
    <TransitionGroup name="ak-toast-slide">
      <div
        v-for="item in toasts"
        :key="item.id"
        class="ak-toast"
        :class="KIND_CLASS[item.kind]"
        role="status"
      >
        <component
          :is="KIND_ICON[item.kind]"
          class="ak-toast-icon"
          :size="16"
          aria-hidden="true"
        />
        <div class="ak-grow">{{ item.message }}</div>
        <button
          class="ak-icon-btn is-sm"
          type="button"
          :aria-label="t('common.dismiss')"
          @click="dismissToast(item.id)"
        >
          <X :size="14" aria-hidden="true" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
/* The group needs a positioned parent so leaving toasts don't reflow. */
.ak-toasts {
  position: fixed;
}
</style>
