/**
 * Swarm list-item access.
 *
 * Mirrors `komodo-main/ui/src/resources/swarm/index.tsx`'s `useSwarm` and
 * `useFullSwarm`:
 *  - `useSwarm` reads the resource's row from `ListSwarms` (one shared query).
 *  - `useFullSwarm` reads `GetSwarm` for the full config.
 */
import { computed, type ComputedRef } from "vue";
import { ListSwarms } from "@/api/komodo-client/types";
import type { SwarmConfig, SwarmListItem } from "@/api/komodo-client/types";
import { useRead } from "@/lib/hooks";

/** The Swarm's row from `ListSwarms`. */
export function useSwarm(id: string | undefined): ComputedRef<SwarmListItem | undefined> {
  const list = useRead("ListSwarms", () => ({}), { refetchInterval: 15_000 });
  return computed(() => (list.data.value ?? []).find((swarm) => swarm.id === id));
}

/** The Swarm's full resource (`GetSwarm`): the `config` lives here. */
export function useFullSwarm(
  id: string | undefined,
): ComputedRef<{ config?: SwarmConfig } | undefined> {
  const full = useRead(
    "GetSwarm",
    () => ({ swarm: id ?? "" }),
    { enabled: computed(() => !!id), refetchInterval: 30_000 },
  );
  return computed(() => full.data.value as { config?: SwarmConfig } | undefined);
}

/** Bridge for call sites that need `ListSwarms`'s return type. */
export type { ListSwarms };
