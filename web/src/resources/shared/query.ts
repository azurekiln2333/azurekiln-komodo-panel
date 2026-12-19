/**
 * Small adapters over the shared query layer (`@/lib/hooks`, `@/lib/query`).
 *
 * `useRead` hands back a query object whose `data` / `isPending` may be a
 * `Ref` or a plain value depending on how the caller composed it. These
 * helpers unwrap either shape inside a `computed`, so every resource
 * component reads `.value` once and stays reactive.
 */
import { computed, unref, type ComputedRef } from "vue";

interface ReadableQuery<T> {
  data?: T | { value: T };
  isPending?: boolean | { value: boolean };
  isFetching?: boolean | { value: boolean };
  refetch?: () => unknown;
}

/** The query's data, unwrapped and reactive. */
export function readData<T>(
  query: ReadableQuery<T> | undefined,
): ComputedRef<T | undefined> {
  return computed(() => {
    const raw = query?.data as unknown;
    return unref(raw as never) as T | undefined;
  });
}

/** The query's pending flag, unwrapped and reactive. */
export function readPending(
  query: ReadableQuery<unknown> | undefined,
): ComputedRef<boolean> {
  return computed(() => {
    const raw = query?.isPending as unknown;
    return Boolean(unref(raw as never));
  });
}

/** Call the query's `refetch` when the layer provides one. */
export function refetchQuery(
  query: ReadableQuery<unknown> | undefined,
): void {
  const refetch = query?.refetch;
  if (typeof refetch === "function") {
    void refetch();
  }
}

/** A typed empty array, so lists never render `undefined`. */
export function readList<T>(
  query: ReadableQuery<T[]> | undefined,
): ComputedRef<T[]> {
  return computed(() => (readData(query).value ?? []) as T[]);
}
