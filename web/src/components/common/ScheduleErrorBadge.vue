<script setup lang="ts">
/**
 * "Schedule Error" badge with the parse failure in a popover.
 *
 * A schedule expression that failed to parse leaves the resource un-runnable,
 * and the error text is the only clue why. The badge is a real button so the
 * popover opens on keyboard focus and on tap as well as hover — the reference
 * shell's hover-only card was unreachable without a mouse.
 */
import { onBeforeUnmount, ref } from "vue";
import { useI18n } from "@/i18n";
import { updateLogToHtml } from "./log-html";

defineProps<{ error?: string }>();

const { t } = useI18n();

const open = ref(false);
const root = ref<HTMLElement | null>(null);

function onDocPointerDown(event: PointerEvent) {
  if (!root.value?.contains(event.target as Node)) open.value = false;
}

function onKey(event: KeyboardEvent) {
  if (event.key === "Escape") open.value = false;
}

function toggle() {
  open.value = !open.value;
  if (open.value) {
    document.addEventListener("pointerdown", onDocPointerDown);
    document.addEventListener("keydown", onKey);
  } else {
    document.removeEventListener("pointerdown", onDocPointerDown);
    document.removeEventListener("keydown", onKey);
  }
}

onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", onDocPointerDown);
  document.removeEventListener("keydown", onKey);
});
</script>

<template>
  <span v-if="error" ref="root" class="schedule-error">
    <button
      class="ak-badge is-danger"
      type="button"
      :aria-expanded="open"
      @click="toggle"
    >
      <svg
        class="ak-icon"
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
      {{ t("schedule.error") }}
    </button>

    <Transition name="ak-dropdown-pop">
      <div v-if="open" class="schedule-error-pop">
        <pre class="ak-mono" v-html="updateLogToHtml(error)" />
      </div>
    </Transition>
  </span>
</template>

<style scoped>
.schedule-error {
  position: relative;
  display: inline-flex;
}

.schedule-error-pop {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 30;
  width: min(600px, 90vw);
  padding: 10px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius);
  background: var(--panel);
  box-shadow: var(--shadow-pop);
}

.schedule-error-pop pre {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
