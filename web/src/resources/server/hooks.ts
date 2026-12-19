/**
 * Server-side lookups shared by the Server resource modules.
 *
 * Kept separate from `./index` so a `.vue` file can import a helper without
 * importing the `ServerComponents` facade (which pulls in every tab).
 *
 * Every `id` argument is a ref-or-getter (`() => props.id`): the query keys
 * off it, so navigating between two Servers re-fetches the right one, and
 * the returned value is a `ComputedRef` so a template that reads
 * `server?.info.state` re-evaluates when the list item arrives.
 */
import { computed, toValue, type ComputedRef, type MaybeRefOrGetter } from "vue";
import { Types } from "@/api/komodo-client";
import { useRead } from "@/lib/hooks";

type ServerId = MaybeRefOrGetter<string | undefined>;

/**
 * The list item of a Server (`ListServers` filtered by id or name).
 *
 * A `names` query keeps the key reactive on the id, so moving between two
 * Server pages refetches the right one; the list request answers in one
 * round trip for a single resource, which is what a detail page needs.
 */
export function useServer(
  id: ServerId,
  useName = false,
  refetchInterval: number | false = 15_000,
): ComputedRef<Types.ServerListItem | undefined> {
  const resolved = computed(() => toValue(id) || undefined);
  const { data } = useRead(
    "ListServers",
    () => ({ query: { names: resolved.value ? [resolved.value] : [] }, limit: 0 }),
    { enabled: () => !!resolved.value, refetchInterval },
  );
  return computed(() => {
    const list = data.value;
    if (!list || !resolved.value) return undefined;
    return useName
      ? list.find((item) => item.name === resolved.value)
      : list.find((item) => item.id === resolved.value);
  });
}

/** The full Server (`GetServer`), which carries its config. */
export function useFullServer(id: ServerId) {
  return useRead(
    "GetServer",
    () => ({ server: toValue(id)! }),
    { enabled: () => !!toValue(id), refetchInterval: 30_000 },
  ).data;
}

/** Every Server. */
export function useServers() {
  return useRead("ListServers", {}, { refetchInterval: 30_000 }).data;
}

export type ServerAddress = {
  raw: string;
  protocol: "http:" | "https:";
  hostname: string;
};

/**
 * The address links use for a Server: `external_address`, else `address`.
 *
 * `address` is the Core -> Periphery socket address (`127.0.0.1:8120`) and
 * usually not reachable from the browser, which is exactly why Komodo has
 * the separate `external_address`.
 */
export function serverAddressFromItem(
  server: Types.ServerListItem | undefined,
): ServerAddress | null {
  const base = server?.info.external_address || server?.info.address;
  if (!base) return null;
  return parseServerAddress(base);
}

/** `ip:port` or a full URL into host + protocol. */
export function parseServerAddress(base: string): ServerAddress | null {
  const trimmed = base.trim().replace(/^ws(s)?:\/\//, "http$1://");
  if (!trimmed) return null;
  const parsed = (() => {
    try {
      return new URL(trimmed);
    } catch {
      try {
        return new URL(`http://${trimmed}`);
      } catch {
        return undefined;
      }
    }
  })();
  if (!parsed) return null;
  return {
    raw: base,
    protocol: parsed.protocol === "https:" ? "https:" : "http:",
    hostname: parsed.hostname,
  };
}

/** A reactive Server address, for the port links. */
export function useServerAddress(id: ServerId): ComputedRef<ServerAddress | null> {
  const server = useServer(id);
  return computed(() => serverAddressFromItem(server.value));
}

/** Whether the Server answers (`ServerState.Ok`), gate for its stats. */
export function useIsServerAvailable(id: ServerId): ComputedRef<boolean> {
  const server = useServer(id);
  return computed(() => server.value?.info.state === Types.ServerState.Ok);
}

/** `GetSystemStats`, polled only while the Server answers. */
export function useServerStats(id: ServerId) {
  const available = useIsServerAvailable(id);
  return useRead(
    "GetSystemStats",
    () => ({ server: toValue(id)! }),
    { enabled: () => !!toValue(id) && available.value, refetchInterval: 10_000 },
  ).data;
}

export interface ServerThresholds {
  cpuWarning: number;
  cpuCritical: number;
  memWarning: number;
  memCritical: number;
  diskWarning: number;
  diskCritical: number;
}

/** Core's defaults when a Server hasn't configured its own. */
const DEFAULT_THRESHOLDS: ServerThresholds = {
  cpuWarning: 75,
  cpuCritical: 90,
  memWarning: 75,
  memCritical: 90,
  diskWarning: 75,
  diskCritical: 90,
};

/** The alert thresholds of a Server, with Core's defaults filled in. */
export function serverThresholds(
  server: Types.ServerListItem | undefined,
): ServerThresholds {
  const thresholds = server?.info.alerting_thresholds;
  if (!thresholds) return DEFAULT_THRESHOLDS;
  return {
    cpuWarning: thresholds.cpu_warning ?? DEFAULT_THRESHOLDS.cpuWarning,
    cpuCritical: thresholds.cpu_critical ?? DEFAULT_THRESHOLDS.cpuCritical,
    memWarning: thresholds.mem_warning ?? DEFAULT_THRESHOLDS.memWarning,
    memCritical: thresholds.mem_critical ?? DEFAULT_THRESHOLDS.memCritical,
    diskWarning: thresholds.disk_warning ?? DEFAULT_THRESHOLDS.diskWarning,
    diskCritical: thresholds.disk_critical ?? DEFAULT_THRESHOLDS.diskCritical,
  };
}

/** The thresholds of a Server by id. */
export function useServerThresholds(id: ServerId): ComputedRef<ServerThresholds> {
  const server = useServer(id);
  return computed(() => serverThresholds(server.value));
}

/**
 * Whether container terminals are disabled on a Server. Unknown (its list
 * item not loaded yet) counts as disabled, so a tab never offers a terminal
 * Periphery would refuse.
 */
export function useContainerTerminalsDisabled(id: ServerId): ComputedRef<boolean> {
  const server = useServer(id);
  return computed(() => server.value?.info.container_terminals_disabled ?? true);
}

/** Whether the Server accepts server-level terminals. */
export function useServerTerminalsDisabled(id: ServerId): ComputedRef<boolean> {
  const server = useServer(id);
  return computed(() => server.value?.info.terminals_disabled ?? true);
}

/** The Server's state intention, version mismatch included. */
export function serverIntent(
  state?: Types.ServerState,
  versionMismatch?: boolean,
) {
  if (state === undefined) return "None" as const;
  if (state === Types.ServerState.Disabled) return "Neutral" as const;
  if (state === Types.ServerState.NotOk) return "Critical" as const;
  return versionMismatch ? "Critical" as const : "Good" as const;
}
