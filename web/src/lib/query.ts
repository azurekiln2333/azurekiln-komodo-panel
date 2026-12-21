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
  shallowReactive,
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

// Track misses and clears by key without wrapping the refs inside each entry.
const cache = shallowReactive(new Map<string, QueryCacheEntry>());
/** Global listeners (used by `useConfigCanWrite`). */
const listeners = new Set<() => void>();
/** Per-entry listeners: updating key A never wakes an observer of key B. */
const entryListeners = new Map<string, Set<() => void>>();

function notifyEntry(hash: string) {
  const perEntry = entryListeners.get(hash);
  if (perEntry) {
    for (const listener of [...perEntry]) listener();
  }
  for (const listener of [...listeners]) listener();
}

function notifyAll() {
  for (const perEntry of [...entryListeners.values()]) {
    for (const listener of [...perEntry]) listener();
  }
  for (const listener of [...listeners]) listener();
}

/** Subscribe to any cache change (used by `useConfigCanWrite`). */
export function subscribeQueryCache(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Subscribe to cache changes of one entry hash. */
export function subscribeQueryEntry(hash: string, listener: () => void): () => void {
  let set = entryListeners.get(hash);
  if (!set) {
    set = new Set();
    entryListeners.set(hash, set);
  }
  set.add(listener);
  return () => {
    const current = entryListeners.get(hash);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) entryListeners.delete(hash);
  };
}

/**
 * The cache entry for `key`, created (empty) when it doesn't exist yet.
 * Reading `entry.data` is reactive: Vue tracks the shallowRef assignment.
 */
export function ensureQueryEntry<T = unknown>(key: QueryKey): QueryCacheEntry<T> {
  const hash = hashQueryKey(key);
  const existing = cache.get(hash) as QueryCacheEntry<T> | undefined;
  if (existing) return existing;
  return createEntry<T>(hash, key);
}

/**
 * The first resource in a cached `List<Type>s` entry which satisfies
 * `predicate`, so a lookup never triggers a request when a list the page
 * already loaded carries the resource.
 */
export function findCachedListItem<T>(
  type: string,
  predicate: (item: T) => boolean,
): T | undefined {
  const prefix = `List${type}s`;
  for (const entry of cache.values()) {
    if (entry.key[0] !== prefix) continue;
    if (entry.status.value !== "success") continue;
    const data = entry.data.value as T[] | undefined;
    if (!Array.isArray(data) || data.length === 0) continue;
    const found = data.find((item) => predicate(item));
    if (found !== undefined) return found;
  }
  return undefined;
}

export function createEntry<T>(hash: string, key: QueryKey): QueryCacheEntry<T> {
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

/**
 * Whether key `hash` has an observer that is currently enabled.
 * Unobserved entries can be marked stale without triggering refetches.
 */
function hasEnabledObserver(hash: string): boolean {
  for (const observer of observers) {
    if (observer.hash !== hash) continue;
    try {
      if (observer.isEnabled()) return true;
    } catch {
      // An observer whose enabled getter throws is treated as off.
    }
  }
  return false;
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

/** One in-flight fetch per entry hash, shared by concurrent callers. */
const inFlight = new Map<string, Promise<unknown>>();

/**
 * Send one request into the cache for `key`. A call while the same
 * entry is already fetching joins it (`force` restarts it instead).
 * Retries are honoured with backoff before the error is stored.
 */
export function fetchQuery<T>(
  key: QueryKey,
  options: FetchQueryOptions<T>,
  force = false,
): Promise<T | undefined> {
  const hash = hashQueryKey(key);
  let entry = cache.get(hash) as QueryCacheEntry<T> | undefined;
  if (!entry) entry = createEntry<T>(hash, key);

  // Concurrent readers share the answer, including the initial GetUser.
  const pending = inFlight.get(hash) as Promise<T | undefined> | undefined;
  if (pending && !force) return pending;
  if (entry.isFetching.value && !force) {
    // Fetching without a tracked promise (an older caller cleared it):
    // never hand back a second request for the same entry.
    return Promise.resolve(entry.data.value);
  }

  entry.isFetching.value = true;
  if (entry.failureReason.value !== undefined) entry.failureReason.value = undefined;

  const runFetch = async (): Promise<T | undefined> => {
    for (let attempt = 0; ; attempt += 1) {
      // A sign-out or account change invalidates both answers and retries.
      if (cache.get(hash) !== entry) return undefined;
      try {
        const data = await options.queryFn();
        if (cache.get(hash) !== entry) return undefined;
        if (entry.data.value !== data) entry.data.value = data;
        if (entry.error.value !== undefined) entry.error.value = undefined;
        if (entry.status.value !== "success") entry.status.value = "success";
        if (entry.failureCount.value !== 0) entry.failureCount.value = 0;
        if (entry.failureReason.value !== undefined) entry.failureReason.value = undefined;
        entry.dataUpdateCount += 1;
        entry.updatedAt = Date.now();
        if (entry.isFetching.value) entry.isFetching.value = false;
        inFlight.delete(hash);
        notifyEntry(hash);
        options.onSuccess?.(data);
        return data;
      } catch (error) {
        if (cache.get(hash) !== entry) return undefined;
        if (shouldRetry(options.retry, attempt, error)) {
          const delay = options.retryDelay
            ? options.retryDelay(attempt, error)
            : Math.min(1_000 * 2 ** attempt, 15_000);
          if (entry.failureCount.value !== attempt + 1) entry.failureCount.value = attempt + 1;
          if (entry.failureReason.value !== error) entry.failureReason.value = error;
          notifyEntry(hash);
          await sleep(delay);
          continue;
        }
        if (entry.error.value !== error) entry.error.value = error;
        if (entry.status.value !== "error") entry.status.value = "error";
        if (entry.failureCount.value !== attempt + 1) entry.failureCount.value = attempt + 1;
        if (entry.failureReason.value !== error) entry.failureReason.value = error;
        if (entry.isFetching.value) entry.isFetching.value = false;
        inFlight.delete(hash);
        notifyEntry(hash);
        options.onError?.(error);
        return undefined;
      }
    }
  };

  const promise = runFetch();
  inFlight.set(hash, promise as Promise<unknown>);
  return promise;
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
    if (!entry) {
      // The previous account's answer must not settle the next login.
      shown = undefined;
      data.value = undefined;
      error.value = undefined;
      failureCount.value = 0;
      failureReason.value = undefined;
      isFetching.value = false;
      isPending.value = true;
      return;
    }
    if (entry.data.value !== undefined) {
      if (data.value !== entry.data.value) data.value = entry.data.value;
      shown = entry.data.value;
    }
    if (error.value !== entry.error.value) error.value = entry.error.value;
    if (failureCount.value !== entry.failureCount.value) {
      failureCount.value = entry.failureCount.value;
    }
    if (failureReason.value !== entry.failureReason.value) {
      failureReason.value = entry.failureReason.value;
    }
    if (isFetching.value !== entry.isFetching.value) {
      isFetching.value = entry.isFetching.value;
    }
    // A settled entry (also an error) is not pending any more: a query
    // whose request failed must never leave `isPending` stuck true.
    if (entry.status.value !== "pending" && isPending.value) {
      isPending.value = false;
    }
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

  // Per-entry subscription: only the entry this observer follows wakes it.
  let stopCache: () => void = () => {};
  const subscribeHash = (hash: string) => {
    stopCache();
    stopCache = subscribeQueryEntry(hash, () => {
      if (disposed) return;
      syncFromEntry(cache.get(activeHash) as QueryCacheEntry<T> | undefined);
    });
  };
  subscribeHash(activeHash);

  const stopWatch = watch(
    readState,
    ([hash, enabled], previous) => {
      if (disposed) return;
      if (!enabled) {
        if (isFetching.value) isFetching.value = false;
        return;
      }
      const hashChanged = hash !== activeHash;
      const becameEnabled = previous !== undefined && previous[1] === false;
      // A token switch can keep both the hash and enabled flag unchanged.
      if (!hashChanged && !becameEnabled && cache.has(hash)) return;
      if (hashChanged) {
        // Keep the table's rows on screen through the change.
        const placeholder = options.placeholderData;
        if (placeholder === "keepPrevious") {
          if (shown !== undefined) data.value = shown;
        } else if (placeholder !== undefined) {
          data.value = placeholder;
        }
        activeHash = hash;
        subscribeHash(hash);
      }
      void run(false);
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
    } else if (!hasEnabledObserver(entry.hash)) {
      // Unobserved: marked stale so the next observation refetches.
      if (entry.status.value !== "pending") entry.status.value = "pending";
      notifyEntry(entry.hash);
    }
  }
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
  if (entry.error.value !== undefined) entry.error.value = undefined;
  if (entry.status.value !== "success") entry.status.value = "success";
  if (entry.failureCount.value !== 0) entry.failureCount.value = 0;
  entry.dataUpdateCount += 1;
  entry.updatedAt = Date.now();
  notifyEntry(hash);
}

/** The keys currently cached (debugging and tests). */
export function queryCacheKeys(): QueryKey[] {
  return [...cache.values()].map((entry) => entry.key);
}

/** Drop every query: called on user switch / sign out. */
export function clearAllQueries(): void {
  inFlight.clear();
  cache.clear();
  notifyAll();
}

// ============== DIAGNOSTICS (tests) ==============

/** Registered `useQuery` observers (regression: must stay bounded). */
export function getObserverCountForTest(): number {
  return observers.size;
}

/** Per-entry cache listeners currently registered. */
export function getListenerCountForTest(): number {
  let count = listeners.size;
  for (const set of entryListeners.values()) count += set.size;
  return count;
}

/** In-flight fetch promises currently tracked. */
export function getInFlightCountForTest(): number {
  return inFlight.size;
}
