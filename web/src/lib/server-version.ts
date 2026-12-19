// No `@/` imports: `node --test` loads this file directly.

/**
 * Whether a Server's Periphery runs another version than Core: both
 * known, and different.
 */
export function serverVersionMismatch(
  coreVersion: string | undefined,
  serverVersion: string | undefined,
): boolean {
  return !!coreVersion && !!serverVersion && coreVersion !== serverVersion;
}
