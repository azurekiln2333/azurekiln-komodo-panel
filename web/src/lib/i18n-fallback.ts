/**
 * Translation with an inline fallback.
 *
 * The `web/src/i18n/locales/*` dictionaries are owned by the i18n workstream
 * and only carry the keys that wave has landed so far; a key that is not in
 * them renders as the raw key (`t("logs.stdout")` -> `"logs.stdout"`). New
 * panels must therefore not render raw keys, but they must also still pick up
 * the real translation the moment the i18n wave adds it.
 *
 * `tf` does exactly that: the dictionary entry when present, the supplied
 * fallback otherwise. Call sites read like `t`, so switching a line to plain
 * `t(...)` later is a one word edit.
 *
 * ```ts
 * tf("quickExec.run", "Run");
 * tf("quickExec.finished", "Finished with exit code {code}", { code });
 * ```
 */
import {
  hasTranslation,
  interpolate,
  t as translate,
  type TranslationParams,
} from "@/i18n";

/** The dictionary entry for `key`, or `fallback` while the key is missing. */
export function tf(
  key: string,
  fallback: string,
  params?: TranslationParams,
): string {
  if (hasTranslation(key)) {
    const value = translate(key, params);
    // A dictionary entry that is still the key itself is a placeholder too.
    return value === key ? interpolate(fallback, params) : value;
  }
  return interpolate(fallback, params);
}
