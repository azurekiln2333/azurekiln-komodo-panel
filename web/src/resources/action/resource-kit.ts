/**
 * Action resource helpers: the `t` the Action pages render through, and the
 * state -> intention mapping for the Action-level state.
 *
 * The shared helpers live in `@/resources/procedure/resource-kit` (one copy
 * for both folders); this barrel re-exports what the Action pages need and
 * adds the Action-specific `intentionTone` bridge.
 */
import { useI18n } from "@/i18n";
import { makeResourceT } from "@/resources/procedure/resource-kit";

/**
 * The `t` for the Action pages: the panel's dictionary when it has the key
 * (its `common.*` labels are already translated in every locale), then the
 * English source text from the shared `TEXT` map, then the key itself.
 */
export function useResourceT() {
  const { t } = useI18n();
  return makeResourceT(t);
}

export {
  actionStateIntention,
  intentionTone,
  fmtNextRun,
} from "@/resources/procedure/procedure-lib";
export {
  fmtDuration,
  fmtTimestamp,
  getRunUpdateQuery,
  getUpdateQuery,
} from "@/resources/procedure/resource-kit";
