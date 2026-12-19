/**
 * The pure, cache-backed single resource lookup behind `useListItem`.
 *
 * `useListItem` is called from inside `computed(() => useListItem(...))`
 * by headers, state badges and tables across the panel. Building a
 * `useQuery` there registered a brand new observer, cache listener and
 * `watch` on every re-evaluation, and each cache write re-evaluated the
 * computed again: an exponential growth of leaked observers which froze
 * the browser's main thread.
 *
 * This module therefore never creates an observer, never subscribes to
 * the cache and never registers a watcher. It only:
 *
 *  1. returns a matching resource already present in a cached
 *     `List<Type>s` entry (zero requests),
 *  2. otherwise follows the shared `List<Type>s` cache entry for the id,
 *     scheduling ONE de-duplicated batched fetch, and
 *  3. reads `entry.data` (a `shallowRef`) so Vue tracks exactly that one
 *     dependency.
 *
 * No `@/` imports: `node --test` loads this file directly.
 */

import {
  ensureQueryEntry,
  fetchQuery,
  findCachedListItem,
  type QueryKey,
} from "./query.ts";

/** Anything the Komodo list endpoints return for one resource. */
export interface ListItemShape {
  id: string;
  name: string;
}

export interface ListItemLookup<T extends ListItemShape> {
  /** The resource type (`Action`, `Stack`, ...). */
  type: string;
  /** The id, or the name when `useName` is set. */
  id: string | undefined;
  /** Match `id` against `name` instead of `id`. */
  useName?: boolean;
  /** How long a cached answer stays fresh (ms, `false` = never stale). */
  refetchInterval?: number | false;
  /** Whether the session is proven; nothing is fetched before it is. */
  authenticated: boolean;
  /** The batched `List<Type>s` request for one id. */
  fetchList: (id: string) => Promise<T[]>;
}

/** Default freshness of a looked up list item. */
export const LIST_ITEM_REFETCH_INTERVAL_MS = 15_000;

/**
 * The list item for `input.id`, or `undefined` until it is known.
 * Safe to call from inside a `computed`: it leaks nothing and starts at
 * most one request per resource type.
 */
export function lookupListItem<T extends ListItemShape>(
  input: ListItemLookup<T>,
): T | undefined {
  const { type, id, useName, authenticated, fetchList } = input;
  if (!id || !authenticated) return undefined;

  const matches = (item: T) => (useName ? item.name === id : item.id === id);

  // 1. A list the page already loaded may carry the resource already.
  const cached = findCachedListItem<T>(type, matches);
  if (cached) return cached;

  // 2. Otherwise follow the shared `List<Type>s` entry for this id.
  const queryKey: QueryKey = [`List${type}s`, { query: { names: [id] } }];
  const entry = ensureQueryEntry<T[]>(queryKey);

  const interval = input.refetchInterval ?? LIST_ITEM_REFETCH_INTERVAL_MS;
  const stale =
    interval !== false &&
    entry.updatedAt > 0 &&
    Date.now() - entry.updatedAt >= interval;
  const needsFetch = entry.status.value === "pending" || stale;

  if (needsFetch) {
    // Scheduled, never started inline: `fetchQuery` writes `isFetching`
    // synchronously, and writing to a ref this lookup reads while a
    // `computed` is evaluating would invalidate it from inside its own
    // run. The microtask also re-checks the entry, so concurrent
    // lookups collapse into the batched request.
    queueMicrotask(() => {
      if (entry.isFetching.value) return;
      if (entry.status.value !== "pending" && !stale) return;
      void fetchQuery<T[]>(queryKey, { queryFn: () => fetchList(id) });
    });
  }

  // 3. Read the entry's data (a `shallowRef`) so Vue tracks the lookup.
  return entry.data.value?.find(matches);
}
