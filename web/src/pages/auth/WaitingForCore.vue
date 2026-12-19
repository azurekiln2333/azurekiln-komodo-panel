<script setup lang="ts">
/**
 * Shown while Komodo Core is unreachable: the stored token may be
 * perfectly valid and Core is restarting behind a proxy, so the user is
 * never sent to the login page on a transient failure. Retries with the
 * backoff the `useUser` root query applies.
 */
import { computed } from "vue";
import { Moon, ServerCrash, Sun } from "lucide-vue-next";
import { Button, IconButton } from "@/ui";
import { useI18n } from "@/i18n";
import { useTheme } from "@/lib/theme";

const { t } = useI18n();
const { cycleTheme, mode } = useTheme();

const props = withDefaults(
  defineProps<{
    /** Number of failed attempts so far. */
    failures?: number;
    /** The last error message, if any. */
    error?: string;
    /** Retrying right now. */
    retrying?: boolean;
    /** Called to force an immediate retry. */
    onRetry?: () => void;
  }>(),
  { failures: 0, retrying: false },
);

const themeTitle = computed(() => {
  if (mode.value === "system") return t("nav.themeSystem");
  return mode.value === "dark" ? t("nav.themeLight") : t("nav.themeDark");
});

/** The glyph is the mode you would switch *to*, matching the topbar switcher. */
const themeGlyph = computed(() => (mode.value === "dark" ? Sun : Moon));

function retry() {
  props.onRetry?.();
}
</script>

<template>
  <div class="waiting-screen" role="alert" aria-live="assertive">
    <div class="waiting-card">
      <div class="waiting-top">
        <span class="waiting-emblem" aria-hidden="true">
          <ServerCrash :size="28" />
        </span>
        <IconButton
          :aria-label="themeTitle"
          :title="themeTitle"
          variant="ghost"
          @click="cycleTheme()"
        >
          <component :is="themeGlyph" :size="16" aria-hidden="true" />
        </IconButton>
      </div>

      <span class="eyebrow">{{ t("auth.eyebrow") }}</span>
      <h1 class="waiting-title">{{ t("auth.waitingForCoreTitle") }}</h1>
      <p class="waiting-hint">{{ t("auth.waitingForCoreHint") }}</p>

      <p v-if="failures > 0" class="waiting-attempt">
        {{ t("auth.waitingForCoreAttempt", { count: failures }) }}
      </p>
      <p v-if="error" class="alert danger" role="alert">{{ error }}</p>

      <Button
        variant="primary"
        block
        :loading="retrying"
        :disabled="retrying"
        @click="retry"
      >
        {{ retrying ? t("auth.retrying") : t("auth.retryNow") }}
      </Button>
    </div>
  </div>
</template>

<style scoped>
.waiting-screen {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  background: var(--bg);
  padding: 24px;
}

.waiting-card {
  width: min(420px, 100%);
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg, 16px);
  padding: 32px 28px 28px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  align-items: center;
  text-align: center;
}

.waiting-top {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.waiting-emblem {
  width: 56px;
  height: 56px;
  border-radius: 16px;
  display: grid;
  place-items: center;
  background: var(--warn-weak);
  color: var(--warn);
}

.waiting-title {
  margin: 0;
  font-size: 1.35rem;
}

.waiting-hint {
  margin: 0;
  color: var(--muted);
  font-size: 0.9rem;
  line-height: 1.6;
}

.waiting-attempt {
  margin: 0;
  color: var(--faint);
  font-size: 0.8rem;
}

.alert.danger {
  width: 100%;
  text-align: left;
  margin: 0;
}
</style>
