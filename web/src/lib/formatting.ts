import type { Types } from "@/api/komodo-client";
import { fmtTimeOfDay } from "./timezone.ts";

export const fmtVersion = (version: Types.Version | undefined) => {
  if (!version) return "...";
  const { major, minor, patch } = version;
  if (major === 0 && minor === 0 && patch === 0) return "Latest";
  return `v${major}.${minor}.${patch}`;
};

export function fmtResourceType(type: string) {
  if (type === "ResourceSync") {
    return "Resource Sync";
  }
  return type;
}

/**
 * The container state for display, including the healthcheck
 * status when it is `unhealthy`, e.g. `running (unhealthy)`.
 */
export function fmtContainerState(
  state: Types.ContainerStateStatusEnum | undefined,
  health?: Types.HealthStatusEnum,
): string | undefined {
  if (health === "unhealthy" && (state === "running" || state === undefined)) {
    return `${state ?? "running"} (unhealthy)`;
  }
  if (health === "starting" && state === "running") {
    return "running (healthcheck starting)";
  }
  return state;
}

export function fmtPortMount(port: Types.Port) {
  return `${port.IP ? port.IP + ":" : ""}${port.PublicPort ?? "NONE"}:${port.PrivatePort ?? "NONE"}${port.Type ? "/" + port.Type : ""}`;
}

export function fmtMaintenanceWindowTime(window: Types.MaintenanceWindow) {
  const time = fmtTimeOfDay(window.hour ?? 0, window.minute ?? 0);
  return `${time} ${window.timezone ? `(${window.timezone})` : ""}`;
}

/** `1.2 GB`, given MB, with a sane zero. */
export function fmtBytes(bytes: number | undefined, decimals = 1): string {
  if (bytes === undefined || !Number.isFinite(bytes)) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB", "PB"];
  let value = Math.abs(bytes);
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  const signed = bytes < 0 ? -value : value;
  return `${signed.toFixed(unit === 0 ? 0 : decimals)} ${units[unit]}`;
}

/** `12.3%`, given a percentage value. */
export function fmtPercent(value: number | undefined, decimals = 1): string {
  if (value === undefined || !Number.isFinite(value)) return "-";
  return `${value.toFixed(decimals)}%`;
}

/** A duration in ms as a short human string (`3m 12s`). */
export function fmtDuration(ms: number | undefined): string {
  if (ms === undefined || !Number.isFinite(ms)) return "-";
  const total = Math.max(0, Math.floor(ms / 1000));
  if (total < 60) return `${total}s`;
  const minutes = Math.floor(total / 60);
  if (minutes < 60) return `${minutes}m ${total % 60}s`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ${minutes % 60}m`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h`;
}

/**
 * A millisecond timestamp as a local date (`2024-05-01`). An absent or
 * invalid value renders as `-` so tables never show `Invalid Date`.
 */
export function fmtDate(epochMs: number | undefined | null): string {
  const date = toDate(epochMs);
  return date ? date.toLocaleDateString(undefined, { year: "numeric", month: "2-digit", day: "2-digit" }) : "-";
}

/** A millisecond timestamp as a local date and time (`2024-05-01 12:30`). */
export function fmtDateTime(epochMs: number | undefined | null): string {
  const date = toDate(epochMs);
  if (!date) return "-";
  return `${date.toLocaleDateString(undefined, { year: "numeric", month: "2-digit", day: "2-digit" })} ${date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`;
}

/** A millisecond timestamp as a local date and time including seconds. */
export function fmtDateWithMinutes(epochMs: number | undefined | null): string {
  return fmtDateTime(epochMs);
}

function toDate(epochMs: number | undefined | null): Date | undefined {
  if (epochMs === undefined || epochMs === null || !Number.isFinite(epochMs)) return undefined;
  const date = new Date(epochMs);
  return Number.isNaN(date.getTime()) ? undefined : date;
}
