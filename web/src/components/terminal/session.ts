/**
 * Per-browser-tab persisted selection of the active terminal on a
 * target, mirroring `useSessionStorage` usage in Komodo's terminal
 * section (`${JSON.stringify(target)}-selected-terminal-v2`).
 */
import type { Types } from "@/api/komodo-client";

export interface TerminalSelection {
  selected?: string;
}

export function sessionStorageKey(target: Types.TerminalTarget): string {
  return `${JSON.stringify(target)}-selected-terminal-v2`;
}

export function readSessionValue(
  key: string,
): TerminalSelection | undefined {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as TerminalSelection;
    return parsed && typeof parsed === "object" ? parsed : undefined;
  } catch {
    return undefined;
  }
}

export function writeSessionValue(key: string, value: TerminalSelection): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage blocked: keep working in memory.
  }
}
