<script setup lang="ts">
/**
 * Tag chip. Komodo stores a tag as `{ name, color }` where `color` names one of
 * the `TagColor` enum members; the hex mapping lives in `@/lib/tags` on the
 * data side so this component only has to paint.
 *
 * A `loading` tag that has not resolved shows a spinner rather than "Unknown"
 * forever, which is the failure mode the reference shell hit.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";

const props = withDefaults(
  defineProps<{
    /** Tag name, or undefined while the list loads. */
    name?: string;
    /** CSS colour; defaults to the neutral muted tone. */
    color?: string;
    loading?: boolean;
    /** Renders a remove affordance and emits `remove`. */
    removable?: boolean;
    /** Small variant for table cells. */
    small?: boolean;
    title?: string;
  }>(),
  { loading: false, removable: false, small: false },
);

const emit = defineEmits<{ (e: "remove"): void; (e: "click"): void }>();

const { t } = useI18n();

const label = computed(() => {
  if (props.name) return props.name;
  return props.loading ? "" : t("common.unknown");
});
</script>

<template>
  <span
    class="ak-tag"
    :class="{ 'is-sm': small }"
    :style="{ '--ak-tag-color': color ?? undefined }"
    :title="title ?? name"
  >
    <span class="ak-tag-dot" aria-hidden="true" />

    <svg
      v-if="loading && !name"
      class="ak-icon ak-spin"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2.5"
      stroke-linecap="round"
      aria-hidden="true"
    >
      <path d="M21 12a9 9 0 1 1-6.2-8.56" />
    </svg>

    <span v-else class="ak-truncate">{{ label }}</span>

    <button
      v-if="removable"
      class="ak-tag-remove"
      type="button"
      :aria-label="t('common.removeTag', { name: label })"
      :title="t('common.remove')"
      @click.stop="emit('remove')"
    >
      <svg
        class="ak-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.5"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <path d="M18 6 6 18M6 6l12 12" />
      </svg>
    </button>
  </span>
</template>

<style scoped>
.ak-tag.is-sm {
  height: 19px;
  padding: 0 6px;
  font-size: 10.5px;
}

.ak-tag-remove {
  display: inline-grid;
  place-items: center;
  width: 14px;
  height: 14px;
  margin-right: -3px;
  padding: 0;
  border: 0;
  border-radius: var(--ak-radius-xs);
  background: transparent;
  color: inherit;
  cursor: pointer;
  opacity: 0.65;
}

.ak-tag-remove:hover {
  opacity: 1;
  background: color-mix(in srgb, currentColor 18%, transparent);
}

.ak-tag-remove .ak-icon {
  width: 10px;
  height: 10px;
}
</style>
