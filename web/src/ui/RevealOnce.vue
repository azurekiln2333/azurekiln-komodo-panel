<script setup lang="ts">
/**
 * Masked secret with a one-way "reveal".
 *
 * A secret (API key, webhook secret, signing key) is shown masked until the
 * operator explicitly reveals it, and once revealed it stays revealed for the
 * life of the component — there is no "hide" step, because the point of the
 * reveal is copying it and re-hiding invites shoulder-surfing confusion. The
 * value is not placed in the DOM at all while masked, so a screenshot or a
 * copy-from-page cannot leak it.
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import CopyButton from "./CopyButton.vue";

const props = withDefaults(
  defineProps<{
    value: string;
    /** Number of visible characters kept at each end when revealed. */
    keep?: number;
    /** Allow the operator to reveal. */
    revealable?: boolean;
    /** Copy button (default on while revealed). */
    copyable?: boolean;
  }>(),
  { keep: 0, revealable: true, copyable: true },
);

const { t } = useI18n();

const revealed = ref(false);

const display = computed(() => {
  if (!props.value) return "";
  if (!revealed.value) return "•".repeat(Math.min(24, Math.max(8, props.value.length)));
  if (props.keep <= 0 || props.value.length <= props.keep * 2) return props.value;
  const head = props.value.slice(0, props.keep);
  const tail = props.value.slice(-props.keep);
  const masked = "•".repeat(Math.max(4, props.value.length - props.keep * 2));
  return `${head}${masked}${tail}`;
});

function reveal() {
  revealed.value = true;
}
</script>

<template>
  <span class="ak-reveal-once">
    <span class="ak-reveal-secret" :aria-label="t('common.secretValue')">
      {{ display }}
    </span>

    <button
      v-if="revealable && !revealed"
      class="ak-btn is-sm"
      type="button"
      @click="reveal"
    >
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
        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
      {{ t("common.reveal") }}
    </button>

    <CopyButton
      v-if="copyable && revealed"
      :content="value"
      as-button
      size="sm"
    />
  </span>
</template>
