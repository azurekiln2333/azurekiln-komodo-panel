/**
 * The panel's theme: `system`, `light` or `dark`, persisted in
 * localStorage under `azurekiln.komodo.theme` and reflected on
 * `<html data-theme="light|dark">` for the CSS custom properties.
 */

import { computed, ref, watch, type Ref } from "vue";

export type ThemeMode = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

const STORAGE_KEY = "azurekiln.komodo.theme";

function readStored(): ThemeMode {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark" || stored === "system") {
      return stored;
    }
  } catch {
    // storage unavailable
  }
  return "system";
}

/** The chosen mode (shared by the whole app). */
export const themeMode: Ref<ThemeMode> = ref(readStored());

const media = ref<MediaQueryList | undefined>(undefined);

function systemPrefersDark(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

const systemDark = ref(systemPrefersDark());

/** The theme actually applied: `dark` or `light`. */
export const resolvedTheme: Ref<ResolvedTheme> = computed(() =>
  themeMode.value === "system"
    ? systemDark.value
      ? "dark"
      : "light"
    : themeMode.value,
);

function applyTheme(resolved: ResolvedTheme) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved;
}

let initialized = false;

/** Hook the system preference listener and the DOM, once. */
export function initTheme() {
  if (initialized) return;
  initialized = true;
  if (typeof window !== "undefined" && window.matchMedia) {
    media.value = window.matchMedia("(prefers-color-scheme: dark)");
    systemDark.value = media.value.matches;
    const onChange = (event: MediaQueryListEvent) => {
      systemDark.value = event.matches;
    };
    media.value.addEventListener("change", onChange);
  }
  watch(
    resolvedTheme,
    (resolved) => applyTheme(resolved),
    { immediate: true },
  );
  watch(
    themeMode,
    (mode) => {
      try {
        localStorage.setItem(STORAGE_KEY, mode);
      } catch {
        // storage unavailable
      }
    },
    { immediate: true },
  );
}

/** Sets the theme mode. */
export function setMode(mode: ThemeMode) {
  themeMode.value = mode;
}

/** Cycles system -> light -> dark -> system. */
export function cycleTheme(): ThemeMode {
  const order: ThemeMode[] = ["system", "light", "dark"];
  const index = order.indexOf(themeMode.value);
  const next = order[(index + 1) % order.length];
  setMode(next);
  return next;
}

/** The shared theme composable: `{ mode, resolved, setMode, cycleTheme }`. */
export function useTheme() {
  initTheme();
  return {
    mode: themeMode,
    resolved: resolvedTheme,
    setMode,
    cycleTheme,
  };
}
