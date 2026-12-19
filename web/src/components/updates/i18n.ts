/**
 * Translation helpers for the updates group.
 *
 * Every label resolves through the shared tri-lingual dictionary via
 * `useI18n().t()`. The update-specific keys (`updates.changesMade`, ...) are
 * not part of the current dictionary yet, so `tUpdate` maps them onto the
 * canonical keys that already exist in all three locales
 * (`resources.common.stage`, `resources.common.stdout`, `errors.notFound`,
 * ...). When the i18n owner adds the `updates.*` entries, only the table below
 * needs deleting — no component changes.
 */
import { t, type TranslationKey, type TranslationParams } from "@/i18n";

/** Update-group label -> the canonical dictionary key that backs it. */
const UPDATE_LABEL_KEYS = {
  "updates.changesMade": "resources.common.unsavedChanges",
  "updates.stage": "resources.common.stage",
  "updates.stageOf": "resources.common.stage",
  "updates.command": "resources.common.command",
  "updates.stdout": "resources.common.stdout",
  "updates.stderr": "resources.common.stderr",
  "updates.shareLink": "common.copy",
  "updates.ongoing": "updates.processing",
  "updates.noLogOutput": "common.emptyHint",
  "updates.notFound": "errors.notFound",
  "updates.targetResource": "common.details",
} as const satisfies Record<string, TranslationKey>;

export type UpdateLabelKey = keyof typeof UPDATE_LABEL_KEYS;

/** Translate an update label through its canonical dictionary key. */
export function tUpdate(
  key: UpdateLabelKey,
  params?: TranslationParams,
): string {
  return t(UPDATE_LABEL_KEYS[key], params);
}
