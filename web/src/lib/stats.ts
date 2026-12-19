// System stats as shown in the stat cards.
//
// No `@/` imports: `node --test` loads this file directly.

/**
 * `used` as a percentage of `total`, `undefined` when it isn't known:
 * no stats (the server unreachable or disabled) or a total of 0, which
 * made `0 / 0` a "NaN%".
 */
export function usagePercent(
  used: number | undefined,
  total: number | undefined,
) {
  if (!total) return undefined;
  const percent = ((used ?? 0) / total) * 100;
  return Number.isFinite(percent) ? percent : undefined;
}

/** The free amount of a total, never negative. */
export function usageRemaining(total: number | undefined, used: number | undefined) {
  if (total === undefined) return undefined;
  return Math.max(0, total - (used ?? 0));
}

/** Which colour band a percentage falls in: ok / warn / crit. */
export function usageBand(percent: number | undefined): "none" | "ok" | "warn" | "crit" {
  if (percent === undefined || !Number.isFinite(percent)) return "none";
  if (percent >= 90) return "crit";
  if (percent >= 70) return "warn";
  return "ok";
}
