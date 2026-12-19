// The historical stats charts of a Server page and of the Stats page:
// what each chart plots, and how often its data is fetched.
//
// No `@/` imports: `node --test` loads this file directly.

import type { Types } from "@/api/komodo-client";

export type StatType =
  | "Cpu"
  | "Memory"
  | "Disk"
  | "Load Average"
  | "Network Ingress"
  | "Network Egress";

/** The charts, in the order shown. */
export const STAT_TYPE_ORDER: StatType[] = [
  "Load Average",
  "Cpu",
  "Memory",
  "Disk",
  "Network Ingress",
  "Network Egress",
];

/**
 * A record's value on a chart: a percentage (CPU, memory, disk), bytes
 * (network) or the 1 minute load. 0 when the record has none (a total
 * of 0 made the Server page's disk chart plot NaN).
 */
export function statValue(stat: Types.SystemStatsRecord, type: StatType) {
  switch (type) {
    case "Cpu":
      return stat.cpu_perc || 0;
    case "Memory":
      return stat.mem_total_gb > 0
        ? (100 * stat.mem_used_gb) / stat.mem_total_gb
        : 0;
    case "Disk":
      return stat.disk_total_gb > 0
        ? (100 * stat.disk_used_gb) / stat.disk_total_gb
        : 0;
    case "Network Ingress":
      return stat.network_ingress_bytes || 0;
    case "Network Egress":
      return stat.network_egress_bytes || 0;
    case "Load Average":
      return stat.load_average?.one ?? 0;
  }
}

/** Whether a chart's value is a percentage (0-100) or raw bytes/load. */
export function statUnit(type: StatType): "percent" | "bytes" | "load" {
  switch (type) {
    case "Cpu":
    case "Memory":
    case "Disk":
      return "percent";
    case "Network Ingress":
    case "Network Egress":
      return "bytes";
    case "Load Average":
      return "load";
  }
}

/** How often the records of a granularity (`Timelength`) are refetched. */
export function historicalRefetchMs(granularity: string) {
  if (granularity === "5-sec") return 5_000;
  if (granularity === "15-sec") return 10_000;
  return 15_000;
}

/** How a chart's time axis labels a timestamp: time of day when the chart spans under 2 hours. */
export function fmtChartTime(ts: number, spanMs: number) {
  const date = new Date(ts);
  if (spanMs < 2 * 60 * 60 * 1000) {
    return date.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
