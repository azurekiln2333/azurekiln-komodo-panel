/**
 * Tri-lingual i18n runtime for the AzureKiln Komodo panel.
 *
 * - `zh-CN` (Simplified Chinese) is the default and the canonical
 *   schema: its keys are the `TranslationKey` union.
 * - `zh-TW` (Traditional Chinese) and `en` (English) are typed
 *   `satisfies Record<TranslationKey, string>`, so `vue-tsc --noEmit`
 *   fails on any missing or extra key.
 * - The chosen locale is persisted in
 *   `localStorage["azurekiln.komodo.locale"]` and mirrored onto
 *   `document.documentElement.lang` (plus `data-locale`) so CSS and
 *   assistive tech see it too.
 *
 * Strings are addressed by a flat, namespaced dot key
 * (`t("auth.loginTitle", { name: "Komodo" })`), interpolated from
 * `{placeholder}` tokens.
 */
import { computed, ref, readonly, type ComputedRef, type Ref } from "vue";
import { zhCN, type TranslationKey } from "./locales/zh-CN";
import { zhTW } from "./locales/zh-TW";
import { en } from "./locales/en";

export type { TranslationKey };

/** The supported UI locales. */
export type Locale = "zh-CN" | "zh-TW" | "en";

/** Every supported locale, in switcher order. */
export const LOCALES: readonly Locale[] = ["zh-CN", "zh-TW", "en"] as const;

/** Short labels for compact switchers (`简 / 繁 / EN`). */
export const LOCALE_LABELS: Record<Locale, string> = {
  "zh-CN": "简",
  "zh-TW": "繁",
  en: "EN",
};

/** Full names, for `aria-label` and locale menus. */
export const LOCALE_NAMES: Record<Locale, string> = {
  "zh-CN": "简体中文",
  "zh-TW": "繁體中文",
  en: "English",
};

/** `localStorage` key holding the chosen locale. */
export const LOCALE_STORAGE_KEY = "azurekiln.komodo.locale";

/** `<html lang>` / `Intl` tag of each locale (no exotic ICU tags). */
export const LOCALE_TAGS: Record<Locale, string> = {
  "zh-CN": "zh-CN",
  "zh-TW": "zh-TW",
  en: "en",
};

/** The dictionary of each locale, keyed by the canonical schema. */
const DICTIONARY_LOOKUP = {
  "zh-CN": zhCN,
  "zh-TW": zhTW,
  en,
} satisfies Record<Locale, Record<TranslationKey, string>>;

/** Set of the canonical keys, for dynamic lookups. */
const KEY_SET = new Set<string>(Object.keys(zhCN));

/** Parameters interpolated into `{placeholder}` tokens. */
export type TranslationParams = Record<string, string | number>;

/** Whether `key` is a key of the canonical schema. */
export function hasTranslation(key: string): key is TranslationKey {
  return KEY_SET.has(key);
}

function isLocale(value: unknown): value is Locale {
  return (
    typeof value === "string" &&
    (LOCALES as readonly string[]).includes(value)
  );
}

/** The persisted locale, or `zh-CN` (the default) when none is stored. */
function initialLocale(): Locale {
  try {
    const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
    if (isLocale(stored)) return stored;
  } catch {
    // Storage blocked (private mode, iframe): fall back to the default.
  }
  return "zh-CN";
}

/** The reactive current locale. */
const locale = ref<Locale>(initialLocale());

/** Mirror the locale onto the document element, for CSS and a11y. */
function applyLocale(next: Locale) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = next;
  document.documentElement.dataset.locale = next;
}

applyLocale(locale.value);

/**
 * Interpolate `{token}` placeholders. Unknown tokens are left as they
 * are, so a missing param shows up in the UI instead of vanishing.
 */
export function interpolate(
  template: string,
  params?: TranslationParams,
): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = params[key];
    return value === undefined || value === null ? match : String(value);
  });
}

/**
 * Translate `key` in the current locale. Falls back to the `zh-CN`
 * schema entry (and finally to the key itself) if a dictionary were to
 * miss it, which the compile-time parity check already prevents.
 */
export function t(
  key: TranslationKey | (string & {}),
  params?: TranslationParams,
): string {
  const dictionary = DICTIONARY_LOOKUP[locale.value] ?? zhCN;
  const template = hasTranslation(key)
    ? (dictionary[key] ?? zhCN[key])
    : key;
  return interpolate(template, params);
}

/** Translate a dynamic key, falling back to another key when unknown. */
export function tOr(
  key: string,
  fallback: TranslationKey,
  params?: TranslationParams,
): string {
  return hasTranslation(key) ? t(key, params) : t(fallback, params);
}

/**
 * The locale as a readonly ref, for `computed` that must re-evaluate
 * on a language change (date formatting, `Intl.*`, document title …).
 */
export const currentLocale: Readonly<Ref<Locale>> = readonly(locale);

/** Set the locale, persist it, and mirror it onto the document. */
export function setLocale(next: Locale): void {
  if (!isLocale(next)) return;
  locale.value = next;
  applyLocale(next);
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, next);
  } catch {
    // Not persisted, the session keeps the choice in memory.
  }
}

/** Cycle `zh-CN -> zh-TW -> en -> zh-CN` (for a compact toggle). */
export function cycleLocale(): Locale {
  const index = LOCALES.indexOf(locale.value);
  const next = LOCALES[(index + 1) % LOCALES.length];
  setLocale(next);
  return next;
}

/** The shape returned by `useI18n()`. */
export interface I18n {
  /** The current locale (readonly ref). */
  locale: Readonly<Ref<Locale>>;
  /** Change the locale (persisted + applied to `<html lang>`). */
  setLocale: (next: Locale) => void;
  /** Cycle to the next locale. */
  cycleLocale: () => Locale;
  /** Translate a key, interpolating `{params}`. */
  t: (
    key: TranslationKey | (string & {}),
    params?: TranslationParams,
  ) => string;
  /** Short alias of `t` for template use. */
  translate: (
    key: TranslationKey | (string & {}),
    params?: TranslationParams,
  ) => string;
  /** Reactive full name of the current locale. */
  localeName: ComputedRef<string>;
  /** Reactive short label of the current locale. */
  localeLabel: ComputedRef<string>;
}

/**
 * The i18n composable. Safe to call repeatedly: the locale is module
 * level state, so every component re-renders together.
 *
 * ```ts
 * const { t, locale, setLocale } = useI18n();
 * t("auth.loginTitle", { name: "Komodo" });
 * ```
 */
export function useI18n(): I18n {
  return {
    locale: currentLocale,
    setLocale,
    cycleLocale,
    t,
    translate: t,
    localeName: computed(() => LOCALE_NAMES[locale.value]),
    localeLabel: computed(() => LOCALE_LABELS[locale.value]),
  };
}

/**
 * A `t()` that can be called outside a component setup (plain helpers,
 * socket handlers) where reactivity isn't needed.
 */
export function translate(
  key: TranslationKey | (string & {}),
  params?: TranslationParams,
): string {
  return t(key, params);
}

/** Translate a dynamic key list, eg. `translateType("resources.types", "Server")`. */
export function translateType(
  namespace: string,
  type: string,
  params?: TranslationParams,
): string {
  const key = `${namespace}.${type}`;
  return tOr(key, `${namespace}.title` as TranslationKey, params);
}

/**
 * A reactive translator: re-evaluates whenever the locale changes.
 * Useful for derived titles and labels.
 */
export function useTranslated<T>(
  fn: (translate: typeof t) => T,
): ComputedRef<T> {
  return computed(() => fn(t));
}

/** The active `Intl` tag for the current locale. */
export function intlTag(): string {
  return LOCALE_TAGS[locale.value];
}

/** Expose the canonical dictionary for tests and parity checks. */
export const DICTIONARIES = DICTIONARY_LOOKUP;
