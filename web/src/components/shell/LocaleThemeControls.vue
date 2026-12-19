<script setup lang="ts">
/**
 * Locale + theme switcher.
 *
 * Sits in the login page's top-right corner and (compact form) in the app
 * topbar. Locale cycles or picks from a small menu (`简 / 繁 / EN`) so the
 * three supported locales are always one click apart; theme cycles
 * light -> dark -> system and shows the resolved glyph.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { useTheme } from "@/lib/theme";

withDefaults(
  defineProps<{
    /** Hide the locale buttons (theme only). */
    themeOnly?: boolean;
    /** Icon-only theme button for a cramped topbar. */
    compact?: boolean;
  }>(),
  { themeOnly: false, compact: false },
);

const { locale, setLocale, t } = useI18n();
const { mode, cycleTheme } = useTheme();

const LOCALES = [
  { value: "zh-CN", label: "简" },
  { value: "zh-TW", label: "繁" },
  { value: "en", label: "EN" },
] as const;

const modeLabel = computed(() => {
  if (mode.value === "light") return t("theme.light");
  if (mode.value === "dark") return t("theme.dark");
  return t("theme.system");
});

const modeTitle = computed(
  () => `${t("theme.label")}: ${modeLabel.value}`,
);
</script>

<template>
  <div class="locale-theme" :class="{ compact }">
    <div v-if="!themeOnly" class="segmented locale-seg" role="group" :aria-label="t('locale.label')">
      <button
        v-for="item in LOCALES"
        :key="item.value"
        type="button"
        :class="{ active: locale === item.value }"
        :aria-pressed="locale === item.value"
        :title="t(`locale.${item.value}`)"
        @click="setLocale(item.value)"
      >
        {{ item.label }}
      </button>
    </div>

    <button
      class="btn ghost theme-btn"
      type="button"
      :title="modeTitle"
      :aria-label="modeTitle"
      @click="cycleTheme"
    >
      <svg
        v-if="mode === 'light'"
        class="icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" />
      </svg>
      <svg
        v-else-if="mode === 'dark'"
        class="icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
      </svg>
      <svg
        v-else
        class="icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <rect x="2" y="4" width="20" height="13" rx="2" />
        <path d="M8 21h8M12 17v4" />
      </svg>
      <span v-if="!compact" class="theme-label">{{ modeLabel }}</span>
    </button>
  </div>
</template>

<style scoped>
.locale-theme {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.locale-seg button {
  padding: 5px 9px;
  font-size: 12px;
}

.theme-btn {
  height: 32px;
  padding-inline: 9px;
  font-size: 12.5px;
}

.locale-theme.compact .theme-label {
  display: none;
}

@media (max-width: 520px) {
  .theme-label {
    display: none;
  }
}
</style>
