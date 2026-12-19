import { useI18n } from "@/i18n";
import { makeResourceT } from "./resource-kit";

/**
 * The `t` used by the Build / Repo / Procedure / Action pages. Thin
 * wrapper so every component in these folders asks for the same thing.
 */
export function useResourceT() {
  const { t } = useI18n();
  return makeResourceT(t);
}
