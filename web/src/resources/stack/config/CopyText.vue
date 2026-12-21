<script setup lang="ts">
/**
 * A read-only readout with an optional copy button, used by the Stack pages
 * for paths, hashes and webhook URLs.
 */
import { computed, onBeforeUnmount, ref } from "vue";
import { useI18n } from "@/i18n";

const props = withDefaults(
  defineProps<{
    content: string;
    label?: string;
    mono?: boolean;
  }>(),
  { label: undefined, mono: true },
);

const { t } = useI18n();
const copied = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;

async function copy() {
  try {
    await navigator.clipboard.writeText(props.content);
    copied.value = true;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      copied.value = false;
    }, 1500);
  } catch {
    // The clipboard is unavailable on plain http; the text stays selectable.
  }
}

onBeforeUnmount(() => {
  if (timer) clearTimeout(timer);
});

const copyLabel = computed(() => (copied.value ? t("common.copied") : t("common.copy")));
</script>

<template>
  <span class="ak-copy-text">
    <code class="ak-copy-text-value ak-truncate" :class="{ 'ak-mono': mono }">{{ content }}</code>
    <button
      type="button"
      class="ak-btn is-sm"
      :title="label ? `${copyLabel} ${label}` : copyLabel"
      :aria-label="label ? `${copyLabel} ${label}` : copyLabel"
      @click="copy"
    >
      {{ copyLabel }}
    </button>
  </span>
</template>

<style scoped>
.ak-copy-text {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
}
.ak-copy-text-value {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 2px 8px;
  border-radius: var(--radius-sm);
  background: var(--panel-2);
  border: 1px solid var(--border);
  font-size: 12.5px;
}
</style>
