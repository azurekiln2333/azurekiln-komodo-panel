<script setup lang="ts">
/**
 * Copy-to-clipboard button.
 *
 * Shows a check for 1.5s after a successful copy. `navigator.clipboard` is
 * unavailable on insecure origins, so there is a `document.execCommand`
 * fallback rather than a silently dead button on a plain-HTTP install.
 */
import { onBeforeUnmount, ref } from "vue";
import { useI18n } from "@/i18n";

const props = withDefaults(
  defineProps<{
    content: string;
    /** Optional visible label next to the icon. */
    label?: string;
    /** Renders a full `.btn` instead of the icon button. */
    asButton?: boolean;
    size?: "sm" | "md";
    disabled?: boolean;
  }>(),
  { asButton: false, size: "md", disabled: false },
);

const { t } = useI18n();

const copied = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;

async function copy() {
  const text = props.content;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      document.body.removeChild(area);
    }
    copied.value = true;
    clearTimeout(timer);
    timer = setTimeout(() => {
      copied.value = false;
    }, 1500);
  } catch {
    copied.value = false;
  }
}

onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <button
    v-if="asButton"
    class="ak-btn copy-btn"
    :class="[{ copied, 'is-sm': size === 'sm' }]"
    type="button"
    :disabled="disabled"
    :title="copied ? t('common.copied') : t('common.copy')"
    @click.stop="copy"
  >
    <svg
      v-if="copied"
      class="ak-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2.2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="m20 6-11 11-5-5" />
    </svg>
    <svg
      v-else
      class="ak-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <rect x="9" y="9" width="12" height="12" rx="2" />
      <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
    </svg>
    {{ label ?? (copied ? t("common.copied") : t("common.copy")) }}
  </button>

  <button
    v-else
    class="ak-icon-btn copy-btn"
    :class="{ copied }"
    type="button"
    :disabled="disabled"
    :aria-label="copied ? t('common.copied') : t('common.copy')"
    :title="copied ? t('common.copied') : t('common.copy')"
    @click.stop="copy"
  >
    <svg
      v-if="copied"
      class="ak-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2.2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="m20 6-11 11-5-5" />
    </svg>
    <svg
      v-else
      class="ak-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <rect x="9" y="9" width="12" height="12" rx="2" />
      <path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" />
    </svg>
  </button>
</template>

<style scoped>
.copy-btn.copied {
  color: var(--ak-success);
}
</style>
