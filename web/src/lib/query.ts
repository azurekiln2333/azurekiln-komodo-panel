/**
 * A lightweight, reactive Vue 3 query cache for the Komodo panel.
 *
 * Zero external runtime dependency. Cache entries are `shallowRef`s,
 * observers are reference counted, polling pauses while the tab is
 * hidden, `placeholderData: "keepPrevious"` keeps the previous page of
 * a table visible while a new key loads, and socket messages invalidate
 * by key prefix.
 */

import {
  getCurrentInstance,
  getCurrentScope,
  isRef,
  onScopeDispose,
  ref,
  shallowRef,
  watch,
  type Ref,
} from "vue";

// ============== KEY RESOLUTION ==============

/** A plain value, a `ref`, or a getter (as Vue's `toValue` takes). */
export type MaybeRefOrGetter<T> = T | Ref<T> | (() => T);

/** Resolves a `MaybeRefOrGetter`. */
export function toValue<T>(source: MaybeRefOrGetter<T>): T {
  if (typeof source === "function") return (source as () => T)();
  if (isRef(source)) return source.value;
  return source as T;
}

/** JSON with sorted object keys, so equal params hash equal. */
export function stableJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value) ?? "null";
  }
  if (Array.isArray(value)) {
    return "[" + value.map((item) => stableJson(item)).join(",") + "]";
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record)
    .filter((key) => record[key] !== undefined)
    .sort();
  return (
    "{" +
    keys
      .map((key) => JSON.stringify(key) + ":" + stableJson(record[key]))
      .join(",") +
    "}"
  );
}

/** A query key array, as `useQuery` and the invalidators take it. */
export type QueryKey = readonly unknown[];

/** The cache hash of a query key. */
export function hashQueryKey(key: QueryKey): string {
  return stableJson(key);
}

/** Whether `key` starts with `prefix` (the invalidator's match rule). */
export function keyMatchesPrefix(key: QueryKey, prefix: QueryKey): boolean {
  if (prefix.length > key.length) return false;
  for (let i = 0; i < prefix.length; i++) {
    if (stableJson(key[i]) !== stableJson(prefix[i])) return false;
  }
  return true;
}

// ============== CACHE ENTRIES ==============

export type QueryStatus = "pending" | "success" | "error";

export interface QueryCacheEntry<T = unknown> {
  hash: string;
  key: QueryKey;
  data: Ref<T | undefined>;
  error: Ref<unknown>;
  status: Ref<QueryStatus>;
  isFetching: Ref<boolean>;
  failureCount: Ref<number>;
  failureReason: Ref<unknown>;
  /** How many answers this entry received (config-access reads it). */
  dataUpdateCount: number;
  updatedAt: number;
}

export interface QueryRetryFn {
  (failureCount: number, error: unknown): boolean | number;
}

export interface QueryRetryDelayFn {
  (failureCount: number, error: unknown): number;
}

const cache = new Map<string, QueryCacheEntry>();
const listeners = new Set<() => void>();

function notify() {
  for (const listener of [...listeners]) listener();
}

/** Subscribe to any cache change (used by `useConfigCanWrite`). */
export function subscribeQueryCache(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function createEntry<T>(hash: string, key: QueryKey): QueryCacheEntry<T> {
  const entry: QueryCacheEntry<T> = {
    hash,
    key,
    data: shallowRef<T | undefined>(undefined) as Ref<T | undefined>,
    error: shallowRef<unknown>(undefined) as Ref<unknown>,
    status: ref<QueryStatus>("pending"),
    isFetching: ref(false),
    failureCount: ref(0),
    failureReason: shallowRef<unknown>(undefined) as Ref<unknown>,
    dataUpdateCount: 0,
    updatedAt: 0,
  };
  cache.set(hash, entry as QueryCacheEntry);
  return entry;
}

/** An entry by key, whether or not anything observes it. */
export function getQueryEntry<T = unknown>(
  key: QueryKey,
): QueryCacheEntry<T> | undefined {
  return cache.get(hashQueryKey(key)) as QueryCacheEntry<T> | undefined;
}

/** The entry's `dataUpdateCount`, 0 when there is none. */
export function getQueryDataUpdateCount(key: QueryKey): number {
  return cache.get(hashQueryKey(key))?.dataUpdateCount ?? 0;
}

/** The data currently cached for a key. */
export function getQueryData<T>(key: QueryKey): T | undefined {
  return getQueryEntry<T>(key)?.data.value;
}

/** The last error of a key's last answer, undefined when it succeeded. */
export function getQueryError(key: QueryKey): unknown {
  return getQueryEntry(key)?.error.value;
}

/** The status of a key's entry (`pending` before any answer). */
export function getQueryStatus(key: QueryKey): QueryStatus {
  return getQueryEntry(key)?.status.value ?? "pending";
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

function shouldRetry(
  retry: QueryRetryFn | number | undefined,
  failureCount: number,
  error: unknown,
): boolean {
  if (retry === undefined) return false;
  if (typeof retry === "number") return failureCount < retry;
  return Boolean(retry(failureCount, error));
}

export interface FetchQueryOptions<T> {
  queryFn: () => Promise<T>;
  retry?: QueryRetryFn | number;
  retryDelay?: QueryRetryDelayFn;
  onSuccess?: (data: T) => void;
  onError?: (error: unknown) => void;
}

/**
 * Send one request into the cache for `key`. A call while the same
 * entry is already fetching joins it (`force` restarts it instead).
 * Retries are honoured with backoff before the error is stored.
 */
export async function fetchQuery<T>(
  key: QueryKey,
  options: FetchQueryOptions<T>,
  force = false,
): Promise<T | undefined> {
  const hash = hashQueryKey(key);
  let entry = cache.get(hash) as QueryCacheEntry<T> | undefined;
  if (!entry) entry = createEntry<T>(hash, key);
  if (entry.isFetching.value && !force) return entry.data.value;

  entry.isFetching.value = true;
  entry.failureReason.value = undefined;

  for (let attempt = 0; ; attempt += 1) {
    try {
      const data = await options.queryFn();
      entry.data.value = data;
      entry.error.value = undefined;
      entry.status.value = "success";
      entry.failureCount.value = 0;
      entry.failureReason.value = undefined;
      entry.dataUpdateCount += 1;
      entry.updatedAt = Date.now();
      entry.isFetching.value = false;
      notify();
      options.onSuccess?.(data);
      return data;
    } catch (error) {
      if (shouldRetry(options.retry, attempt, error)) {
        const delay = options.retryDelay
          ? options.retryDelay(attempt, error)
          : Math.min(1_000 * 2 ** attempt, 15_000);
        entry.failureCount.value = attempt + 1;
        entry.failureReason.value = error;
        notify();
        await sleep(delay);
        continue;
      }
      entry.error.value = error;
      entry.status.value = "error";
      entry.failureCount.value = attempt + 1;
      entry.failureReason.value = error;
      entry.isFetching.value = false;
      notify();
      options.onError?.(error);
      return undefined;
    }
  }
}

// ============== OBSERVERS & POLLING ==============

interface Observer {
  hash: string;
  isEnabled: () => boolean;
  refetchInterval: () => number | false | undefined;
  refresh: () => Promise<void>;
}

const observers = new Set<Observer>();
let pollTimer: ReturnType<typeof setInterval> | undefined;
let visibilityHooked = false;

function isHidden() {
  return (
    typeof document !== "undefined" && document.visibilityState === "hidden"
  );
}

function startPolling() {
  if (pollTimer !== undefined) return;
  pollTimer = setInterval(() => {
    if (isHidden()) return;
    const now = Date.now();
    for (const observer of observers) {
      if (!observer.isEnabled()) continue;
      const interval = observer.refetchInterval();
      if (!interval) continue;
      const entry = cache.get(observer.hash);
      if (!entry || entry.isFetching.value) continue;
      if (now - entry.updatedAt >= interval) void observer.refresh();
    }
  }, 1_000);
}

function stopPollingIfIdle() {
  if (observers.size > 0 || pollTimer === undefined) return;
  clearInterval(pollTimer);
  pollTimer = undefined;
}

function hookVisibility() {
  if (visibilityHooked || typeof document === "undefined") return;
  visibilityHooked = true;
  document.addEventListener("visibilitychange", () => {
    if (isHidden()) return;
    // Back in view: resume every polled query that is due.
    const now = Date.now();
    for (const observer of observers) {
      if (!observer.isEnabled()) continue;
      const interval = observer.refetchInterval();
      if (!interval) continue;
      const entry = cache.get(observer.hash);
      if (!entry || entry.isFetching.value) continue;
      if (now - entry.updatedAt >= interval) void observer.refresh();
    }
  });
}

// ============== useQuery ==============

export interface UseQueryOptions<T> {
  /** The cache key; a change of it refetches. */
  queryKey: MaybeRefOrGetter<QueryKey>;
  /** The request, given the resolved key. */
  queryFn: (key: QueryKey) => Promise<T>;
  /** Gated off while false (eg. no auth yet). */
  enabled?: MaybeRefOrGetter<boolean>;
  /** Poll interval in ms, `false` / `0` for none. */
  refetchInterval?: MaybeRefOrGetter<number | false | undefined>;
  /**
   * Data shown while the new key loads. `"keepPrevious"` keeps the last
   * answer of this observer, so sorting / paging / searching a table
   * never flashes an empty body.
   */
  placeholderData?: T | "keepPrevious";
  retry?: QueryRetryFn | number;
  retryDelay?: QueryRetryDelayFn;
  onSuccess?: (data: T) => void;
  onError?: (error: unknown) => void;
}

export interface UseQueryReturn<T> {
  data: Ref<T | undefined>;
  error: Ref<unknown>;
  isPending: Ref<boolean>;
  isFetching: Ref<boolean>;
  failureCount: Ref<number>;
  failureReason: Ref<unknown>;
  refetch: () => Promise<void>;
}

/**
 * Observe a query. Everything reactive (`queryKey`, `enabled`,
 * `refetchInterval`) is watched: a route param change re-runs the
 * request without remounting the page.
 */
export function useQuery<T>(options: UseQueryOptions<T>): UseQueryReturn<T> {
  const data = shallowRef<T | undefined>(undefined) as Ref<T | undefined>;
  const error = shallowRef<unknown>(undefined) as Ref<unknown>;
  const isPending = ref(true);
  const isFetching = ref(false);
  const failureCount = ref(0);
  const failureReason = shallowRef<unknown>(undefined) as Ref<unknown>;

  let disposed = false;
  /** The last data seen, for `keepPrevious`. */
  let shown: T | undefined;
  const readState = () => {
    const key = toValue(options.queryKey);
    return [
      hashQueryKey(key),
      Boolean(toValue(options.enabled ?? true)),
    ] as const;
  };

  let activeHash = readState()[0];

  const syncFromEntry = (entry: QueryCacheEntry<T> | undefined) => {
    if (!entry) return;
    if (entry.data.value !== undefined) {
      data.value = entry.data.value;
      shown = entry.data.value;
    }
    error.value = entry.error.value;
    failureCount.value = entry.failureCount.value;
    failureReason.value = entry.failureReason.value;
    isFetching.value = entry.isFetching.value;
    if (entry.status.value === "success") isPending.value = false;
  };

  const run = async (force: boolean): Promise<void> => {
    if (disposed) return;
    if (!toValue(options.enabled ?? true)) return;
    const key = toValue(options.queryKey);
    activeHash = hashQueryKey(key);
    await fetchQuery<T>(
      key,
      {
        queryFn: () => options.queryFn(key),
        retry: options.retry,
        retryDelay: options.retryDelay,
        onSuccess: (result) => {
          shown = result;
          if (!disposed && activeHash === hashQueryKey(key)) {
            isPending.value = false;
            error.value = undefined;
          }
          options.onSuccess?.(result);
        },
        onError: (err) => {
          if (!disposed && activeHash === hashQueryKey(key)) {
            error.value = err;
            isPending.value = false;
          }
          options.onError?.(err);
        },
      },
      force,
    );
    if (disposed) return;
    syncFromEntry(cache.get(activeHash) as QueryCacheEntry<T> | undefined);
  };

  const observer: Observer = {
    // Always the key the observer's current answer belongs to.
    get hash() {
      return activeHash;
    },
    isEnabled: () => Boolean(toValue(options.enabled ?? true)),
    refetchInterval: () => toValue(options.refetchInterval ?? false),
    refresh: () => run(true),
  };
  observers.add(observer);

  const stopCache = subscribeQueryCache(() => {
    if (disposed) return;
    syncFromEntry(cache.get(activeHash) as QueryCacheEntry<T> | undefined);
  });

  const stopWatch = watch(
    readState,
    ([hash, enabled]) => {
      if (disposed || !enabled) {
        if (!enabled) isFetching.value = false;
        return;
      }
      if (hash !== activeHash) {
        // Keep the table's rows on screen through the change.
        const placeholder = options.placeholderData;
        if (placeholder === "keepPrevious") {
          if (shown !== undefined) data.value = shown;
        } else if (placeholder !== undefined) {
          data.value = placeholder;
        }
        activeHash = hash;
      }
      void run(true);
    },
    { flush: "sync" },
  );

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    stopWatch();
    stopCache();
    observers.delete(observer);
    stopPollingIfIdle();
  };
  if (getCurrentScope() || getCurrentInstance()) onScopeDispose(dispose);

  hookVisibility();
  startPolling();

  const enabled = toValue(options.enabled ?? true);
  if (enabled) {
    const placeholder = options.placeholderData;
    if (placeholder !== undefined && placeholder !== "keepPrevious") {
      data.value = placeholder;
      shown = placeholder;
    }
    const entry = cache.get(activeHash) as QueryCacheEntry<T> | undefined;
    if (entry) syncFromEntry(entry);
    void run(false);
  }

  return {
    data,
    error,
    isPending,
    isFetching,
    failureCount,
    failureReason,
    refetch: () => run(true),
  };
}

// ============== INVALIDATION ==============

function observerFor(hash: string): Observer | undefined {
  for (const observer of observers) {
    if (observer.hash === hash) return observer;
  }
  return undefined;
}

/**
 * Refetch every query whose key starts with one of `prefixes`. A
 * message burst invalidates the same key repeatedly; the entry's
 * in-flight guard keeps it to one request (see `coalescedInvalidator`).
 */
export function invalidateQueries(...prefixes: QueryKey[]): void {
  const matching = [...cache.values()].filter(
    (entry) =>
      prefixes.length === 0 ||
      prefixes.some((prefix) => keyMatchesPrefix(entry.key, prefix)),
  );
  for (const entry of matching) {
    const observer = observerFor(entry.hash);
    if (observer) {
      void observer.refresh();
    } else {
      // Unobserved: marked stale so the next observation refetches.
      entry.status.value = "pending";
    }
  }
  notify();
}

/** Refetch observed queries, optionally only those under `prefix`. */
export function refetchQueries(
  prefix?: QueryKey,
  options: { cancelRefetch?: boolean } = {},
): void {
  const targets: Observer[] = [];
  for (const observer of observers) {
    if (prefix) {
      const entry = cache.get(observer.hash);
      if (!entry || !keyMatchesPrefix(entry.key, prefix)) continue;
    }
    const entry = cache.get(observer.hash);
    if (entry?.isFetching.value && options.cancelRefetch === false) continue;
    targets.push(observer);
  }
  for (const observer of targets) void observer.refresh();
}

/** Write a value straight into a query's cache (eg. `Update<Type>`). */
export function setQueryData<T>(key: QueryKey, value: T): void {
  const hash = hashQueryKey(key);
  const entry =
    (cache.get(hash) as QueryCacheEntry<T> | undefined) ??
    createEntry<T>(hash, key);
  entry.data.value = value;
  entry.error.value = undefined;
  entry.status.value = "success";
  entry.failureCount.value = 0;
  entry.dataUpdateCount += 1;
  entry.updatedAt = Date.now();
  notify();
}

/** The keys currently cached (debugging and tests). */
export function queryCacheKeys(): QueryKey[] {
  return [...cache.values()].map((entry) => entry.key);
}

/** Drop every query: called on user switch / sign out. */
export function clearAllQueries(): void {
  cache.clear();
  notify();
}
