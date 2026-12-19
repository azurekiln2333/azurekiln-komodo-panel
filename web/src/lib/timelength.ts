// Core's `Timelength` values (`"15-sec"`, `"1-hr"`, ...) as durations.
//
// No `@/` imports: `node --test` loads this file directly.

const UNIT_MS: Record<string, number> = {
  sec: 1_000,
  min: 60_000,
  hr: 3_600_000,
  day: 86_400_000,
  wk: 604_800_000,
};

/** A `Timelength` in milliseconds, `undefined` for one it can't read. */
export function timelengthMs(timelength: string | undefined) {
  const match = /^(\d+)-(sec|min|hr|day|wk)$/.exec(timelength ?? "");
  if (!match) return undefined;
  return Number(match[1]) * UNIT_MS[match[2]];
}

/** The options the Stats page's granularity selector offers. */
export const TIMELENGTHS = [
  "5-sec",
  "15-sec",
  "1-min",
  "5-min",
  "15-min",
  "1-hr",
  "6-hr",
  "1-day",
  "1-wk",
] as const;
