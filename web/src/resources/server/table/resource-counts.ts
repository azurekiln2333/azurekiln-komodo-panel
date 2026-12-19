/**
 * How many Stacks, Deployments and Repos each Server has.
 *
 * Counted by Core (`GetServerResourceCounts`, over the resources the user can
 * read) rather than by loading every Stack / Deployment / Repo list and
 * counting client side — three unbounded lists, refetched on every deploy
 * message, just to draw a number.
 *
 * The result is cached under a key no socket message prefix matches, and it
 * is invalidated explicitly when an operation can change the counts
 * (`changesServerResourceCounts`).
 */
import { computed, type ComputedRef } from "vue";
import { useRead } from "@/lib/hooks";
import { SERVER_RESOURCE_COUNTS_KEY } from "@/lib/server-resource-counts";

export type ServerResourceCounts = Record<string, number>;

/**
 * A reactive `{ [serverId]: count }` map. `serverIds` is a getter so the
 * table can pass a computed list and the request re-runs when the page of
 * Servers changes.
 */
export function useServerResourceCounts(
  serverIds: () => string[],
): ComputedRef<ServerResourceCounts | undefined> {
  const ids = computed(serverIds);
  const { data } = useRead(
    "GetServerResourceCounts",
    () => ({ server_ids: ids.value }),
    {
      enabled: () => ids.value.length > 0,
      // Counts change on resource writes, not on a timer.
      refetchInterval: false,
    },
  );

  return computed(() => {
    const counts = data.value;
    if (!counts) return undefined;
    const total: ServerResourceCounts = {};
    for (const entry of counts) {
      total[entry.server_id] =
        (entry.stacks ?? 0) + (entry.deployments ?? 0) + (entry.repos ?? 0);
    }
    return total;
  });
}

/** Re-exported so the socket invalidator and the table share one key. */
export { SERVER_RESOURCE_COUNTS_KEY };
