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
import { Monitor, Moon, Sun } from "@/ui/ak-icons";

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

const ModeIcon = computed(() => {
  if (mode.value === "light") return Sun;
  if (mode.value === "dark") return Moon;
  return Monitor;
});
</script>

<template>
  <div class="locale-theme" :class="{ compact }">
    <div
      v-if="!themeOnly"
      class="ak-segmented is-sm locale-seg"
      role="group"
      :aria-label="t('locale.label')"
    >
      <button
        v-for="item in LOCALES"
        :key="item.value"
        type="button"
        :class="{ 'is-active': locale === item.value }"
        :aria-pressed="locale === item.value"
        :title="t(`locale.${item.value}`)"
        @click="setLocale(item.value)"
      >
        {{ item.label }}
      </button>
    </div>

    <button
      class="ak-icon-btn theme-btn"
      type="button"
      :title="modeTitle"
      :aria-label="modeTitle"
      @click="cycleTheme"
    >
      <component :is="ModeIcon" class="ak-ico" :size="18" aria-hidden="true" />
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

.theme-btn {
  gap: 6px;
  width: auto;
  padding-inline: 8px;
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
