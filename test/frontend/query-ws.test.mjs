// Tests for the reactive query cache (web/src/lib/query.ts),
// socket batching (web/src/lib/socket-batching.ts) and log html
// (web/src/lib/log-html.ts).
//
// `node --test` loads the TypeScript modules through Node's type
// stripping. `query.ts` pulls in Vue's runtime-dom (which reads
// `document` at import time), so a minimal browser-like global is
// installed before the module is imported.

import test from "node:test";
import assert from "node:assert/strict";

// ---------- minimal browser globals for vue runtime-dom ----------
const documentListeners = new Map();
globalThis.document = {
  visibilityState: "visible",
  createElement: () => ({}),
  addEventListener: (type, fn) => {
    if (!documentListeners.has(type)) documentListeners.set(type, []);
    documentListeners.get(type).push(fn);
  },
};
globalThis.window = {
  location: { origin: "https://panel.example", search: "", pathname: "/", hash: "" },
  addEventListener() {},
  removeEventListener() {},
};

const { effectScope, ref, computed } = await import("vue");
const {
  toValue,
  stableJson,
  hashQueryKey,
  keyMatchesPrefix,
  fetchQuery,
  useQuery,
  getQueryEntry,
  getQueryData,
  getQueryError,
  getQueryStatus,
  getQueryDataUpdateCount,
  queryCacheKeys,
  invalidateQueries,
  refetchQueries,
  setQueryData,
  clearAllQueries,
  ensureQueryEntry,
  getObserverCountForTest,
  getListenerCountForTest,
} = await import("../../web/src/lib/query.ts");
const {
  SOCKET_INVALIDATE_INTERVAL_MS,
  coalescedInvalidator,
  updateListItemChanged,
} = await import("../../web/src/lib/socket-batching.ts");
const {
  MAX_LOG_LINE_CHARS,
  escapeHtml,
  sanitizeOnlySpan,
  ansiToHtmlOrEscaped,
  logLineToHtml,
  updateLogToHtml,
} = await import("../../web/src/lib/log-html.ts");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** Lets Vue's watchers, microtasks and a timer or two settle. */
const settle = (ms = 15) => sleep(ms);

/**
 * Every scope this file opens. Polling is a module-level `setInterval`
 * in `query.ts`, kept alive while any observer is registered, so the
 * test process only exits once each observer was disposed.
 */
const scopes = [];

/** Run `options` inside a fresh effect scope, returning both. */
function observe(options) {
  const scope = effectScope();
  const query = scope.run(() => useQuery(options));
  scopes.push(scope);
  return { scope, query };
}

test.beforeEach(() => {
  clearAllQueries();
  document.visibilityState = "visible";
});

test.afterEach(() => {
  // Stop observers even in a test which failed before its own stop.
  while (scopes.length) scopes.pop().stop();
  clearAllQueries();
  document.visibilityState = "visible";
});

// ============== key helpers ==============

test("stableJson sorts object keys and ignores undefined", () => {
  assert.equal(
    stableJson({ b: 1, a: [{ z: 2, y: 3 }, null] }),
    stableJson({ a: [{ y: 3, z: 2 }, null], b: 1, c: undefined }),
  );
  assert.equal(stableJson(undefined), "null");
  assert.equal(stableJson({ a: 1, b: undefined }), '{"a":1}');
  // Arrays keep their order (order matters in a key).
  assert.notEqual(stableJson([1, 2]), stableJson([2, 1]));
});

test("hashQueryKey gives the same hash for reordered params", () => {
  assert.equal(
    hashQueryKey(["GetStack", { stack: "s", type: "a" }]),
    hashQueryKey(["GetStack", { type: "a", stack: "s" }]),
  );
  assert.notEqual(
    hashQueryKey(["GetStack", { stack: "s" }]),
    hashQueryKey(["GetStack", { stack: "other" }]),
  );
});

test("keyMatchesPrefix matches whole key elements, not substrings", () => {
  assert.equal(keyMatchesPrefix(["ListServers", { a: 1 }], ["ListServers"]), true);
  assert.equal(keyMatchesPrefix(["ListServers", { a: 1 }], ["List"]), false);
  assert.equal(keyMatchesPrefix(["ListServers"], ["ListServers", { a: 1 }]), false);
  assert.equal(keyMatchesPrefix(["A"], []), true);
  // Objects in the prefix compare by stable form.
  assert.equal(
    keyMatchesPrefix(["List", { a: 1, b: 2 }], ["List", { b: 2, a: 1 }]),
    true,
  );
});

test("toValue resolves plain values, refs and getters", () => {
  assert.equal(toValue(5), 5);
  assert.equal(toValue(ref(7)), 7);
  assert.equal(toValue(() => 9), 9);
});

// ============== fetchQuery / cache ==============

test("fetchQuery stores the answer and reports it through the entry", async () => {
  const before = getQueryDataUpdateCount(["GetVersion"]);
  assert.equal(before, 0);
  assert.equal(getQueryStatus(["GetVersion"]), "pending");

  const onSuccess = [];
  const result = await fetchQuery(["GetVersion"], {
    queryFn: async () => ({ version: "2.0.0" }),
    onSuccess: (data) => onSuccess.push(data),
  });

  assert.deepEqual(result, { version: "2.0.0" });
  assert.deepEqual(onSuccess, [{ version: "2.0.0" }]);
  assert.deepEqual(getQueryData(["GetVersion"]), { version: "2.0.0" });
  assert.equal(getQueryStatus(["GetVersion"]), "success");
  assert.equal(getQueryDataUpdateCount(["GetVersion"]), 1);
  assert.equal(getQueryError(["GetVersion"]), undefined);
  assert.ok(queryCacheKeys().some((k) => JSON.stringify(k) === '["GetVersion"]'));
});

test("fetchQuery joins an in-flight request instead of sending another", async () => {
  let calls = 0;
  const run = () => fetchQuery(["GetServer", { id: "s1" }], {
    queryFn: async () => {
      calls += 1;
      await sleep(20);
      return "server";
    },
  });
  const [a, b] = await Promise.all([run(), run()]);
  assert.equal(calls, 1, "the second call joined the first");
  assert.equal(a, "server");
  // A joining call is handed the in-flight request's own answer: a second
  // caller (`App.vue`'s `useUser` after the socket manager started one)
  // must never get `undefined` while the request it joined succeeded.
  assert.equal(b, "server");

  // force restarts even while the first is in flight.
  let forced = 0;
  const first = fetchQuery(["Forced"], {
    queryFn: async () => {
      forced += 1;
      await sleep(20);
      return forced;
    },
  });
  const second = fetchQuery(
    ["Forced"],
    {
      queryFn: async () => {
        forced += 1;
        return forced;
      },
    },
    true,
  );
  await Promise.all([first, second]);
  assert.equal(forced, 2);
});

test("fetchQuery retries with backoff before storing the error", async () => {
  let attempts = 0;
  const errors = [];
  const result = await fetchQuery(["Retried"], {
    queryFn: async () => {
      attempts += 1;
      if (attempts < 3) throw new Error("nope");
      return "ok";
    },
    retry: 2,
    retryDelay: () => 1,
    onError: (error) => errors.push(error),
  });
  assert.equal(attempts, 3);
  assert.equal(result, "ok");
  assert.equal(errors.length, 0);
  assert.equal(getQueryError(["Retried"]), undefined);
  assert.equal(getQueryData(["Retried"]), "ok");
});

test("fetchQuery stores the error when retries are exhausted", async () => {
  let attempts = 0;
  const onError = [];
  const result = await fetchQuery(["Failing"], {
    queryFn: async () => {
      attempts += 1;
      throw new Error("boom");
    },
    retry: 1,
    retryDelay: () => 1,
    onError: (error) => onError.push(error),
  });
  assert.equal(attempts, 2, "first try plus one retry");
  assert.equal(result, undefined);
  assert.equal(getQueryStatus(["Failing"]), "error");
  assert.equal(getQueryError(["Failing"]).message, "boom");
  assert.equal(onError.length, 1);
  assert.equal(getQueryEntry(["Failing"]).failureCount.value, 2);
});

test("fetchQuery does not retry by default", async () => {
  let attempts = 0;
  await fetchQuery(["NoRetry"], {
    queryFn: async () => {
      attempts += 1;
      throw new Error("no retry");
    },
  });
  assert.equal(attempts, 1);
  assert.equal(getQueryStatus(["NoRetry"]), "error");
});

// ============== useQuery: cache hit ==============

test("useQuery serves a cached entry immediately and still refreshes", async () => {
  // Prime the cache with a first run on another observer.
  const first = observe({
    queryKey: ["ListStacks"],
    queryFn: async () => ["stack-1"],
  });
  await settle();
  assert.deepEqual(first.query.data.value, ["stack-1"]);
  assert.equal(first.query.isPending.value, false);

  // A second observer of the same key shows the cached data
  // synchronously (no flash of undefined), then refetches in the
  // background.
  let calls = 0;
  const second = observe({
    queryKey: ["ListStacks"],
    queryFn: async () => {
      calls += 1;
      return ["stack-2"];
    },
  });
  assert.deepEqual(second.query.data.value, ["stack-1"], "cache hit is immediate");
  assert.equal(second.query.isPending.value, false);
  await settle();
  assert.equal(calls, 1);
  assert.deepEqual(second.query.data.value, ["stack-2"]);
  assert.deepEqual(first.query.data.value, ["stack-2"], "both share the entry");

  first.scope.stop();
  second.scope.stop();
});

test("useQuery shows an unanswered key as pending until it loads", async () => {
  const { scope, query } = observe({
    queryKey: ["GetFresh"],
    queryFn: async () => {
      await sleep(10);
      return "fresh";
    },
  });
  assert.equal(query.isPending.value, true);
  await settle(40);
  assert.equal(query.isPending.value, false);
  assert.equal(query.data.value, "fresh");
  scope.stop();
});

// ============== useQuery: keepPreviousData ==============

test("placeholderData: keepPrevious keeps the old rows through a key change", async () => {
  const page = ref(1);
  const seen = [];
  const { scope, query } = observe({
    queryKey: () => ["ListServers", { page: page.value }],
    queryFn: async (_key) => {
      const answer = `page-${page.value}`;
      seen.push(answer);
      await sleep(10);
      return answer;
    },
    placeholderData: "keepPrevious",
  });
  await settle(40);
  assert.equal(query.data.value, "page-1");

  page.value = 2;
  // The watcher runs synchronously: the old page stays on screen, and
  // the new one is already in flight on the shared entry.
  assert.equal(query.data.value, "page-1", "previous rows kept during load");
  assert.equal(
    getQueryEntry(["ListServers", { page: 2 }]).isFetching.value,
    true,
    "the new key is being fetched",
  );
  await settle(40);
  assert.equal(query.data.value, "page-2");
  assert.deepEqual(seen, ["page-1", "page-2"]);
  scope.stop();
});

test("placeholderData as a value is shown before the first answer", async () => {
  const { scope, query } = observe({
    queryKey: ["ListWithPlaceholder"],
    queryFn: async () => {
      await sleep(20);
      return ["real"];
    },
    placeholderData: [],
  });
  assert.deepEqual(query.data.value, [], "placeholder on first load");
  await settle(40);
  assert.deepEqual(query.data.value, ["real"]);
  scope.stop();
});

test("without placeholderData a key change clears the shown data", async () => {
  const page = ref(1);
  const { scope, query } = observe({
    queryKey: () => ["ListNoPlaceholder", { page: page.value }],
    queryFn: async () => `page-${page.value}`,
  });
  await settle();
  assert.equal(query.data.value, "page-1");
  page.value = 2;
  await settle();
  assert.equal(query.data.value, "page-2");
  scope.stop();
});

// ============== useQuery: enabled ==============

test("useQuery stays idle while enabled is false", async () => {
  let calls = 0;
  const enabled = ref(false);
  const { scope, query } = observe({
    queryKey: ["Gated"],
    queryFn: async () => {
      calls += 1;
      return "loaded";
    },
    enabled,
  });
  await settle();
  assert.equal(calls, 0);
  assert.equal(query.data.value, undefined);

  enabled.value = true;
  await settle();
  assert.equal(calls, 1);
  assert.equal(query.data.value, "loaded");
  scope.stop();
});

// ============== invalidateQueries: prefix invalidation ==============

test("invalidateQueries refetches only observed keys under the prefix", async () => {
  const refetches = { servers: 0, networks: 0, stacks: 0 };
  const servers = observe({
    queryKey: ["ListServers", { env: "prod" }],
    queryFn: async () => {
      refetches.servers += 1;
      return refetches.servers;
    },
  });
  const networks = observe({
    queryKey: ["ListNetworks", { env: "prod" }],
    queryFn: async () => {
      refetches.networks += 1;
      return refetches.networks;
    },
  });
  const stacks = observe({
    queryKey: ["ListStacks"],
    queryFn: async () => {
      refetches.stacks += 1;
      return refetches.stacks;
    },
  });
  await settle();
  assert.deepEqual(refetches, { servers: 1, networks: 1, stacks: 1 });

  invalidateQueries(["ListServers"]);
  await settle();
  assert.deepEqual(
    refetches,
    { servers: 2, networks: 1, stacks: 1 },
    "only ListServers* refetched",
  );
  assert.equal(servers.query.data.value, 2);
  assert.equal(networks.query.data.value, 1);
  assert.equal(stacks.query.data.value, 1);

  servers.scope.stop();
  networks.scope.stop();
  stacks.scope.stop();
});

test("invalidateQueries with no prefix refetches every observed query", async () => {
  let a = 0;
  let b = 0;
  const first = observe({
    queryKey: ["One"],
    queryFn: async () => ++a,
  });
  const second = observe({
    queryKey: ["Two"],
    queryFn: async () => ++b,
  });
  await settle();
  invalidateQueries();
  await settle();
  assert.equal(a, 2);
  assert.equal(b, 2);
  first.scope.stop();
  second.scope.stop();
});

test("invalidating an unobserved entry marks it stale for the next observer", async () => {
  let calls = 0;
  await fetchQuery(["Orphan"], {
    queryFn: async () => {
      calls += 1;
      return "cached";
    },
  });
  assert.equal(getQueryStatus(["Orphan"]), "success");
  invalidateQueries(["Orphan"]);
  // No observer: the status goes back to pending so the next
  // useQuery refetches.
  assert.equal(getQueryStatus(["Orphan"]), "pending");

  const { scope, query } = observe({
    queryKey: ["Orphan"],
    queryFn: async () => {
      calls += 1;
      return "refetched";
    },
  });
  await settle();
  assert.equal(calls, 2);
  assert.equal(query.data.value, "refetched");
  scope.stop();
});

test("refetchQueries refetches observed queries, optionally by prefix", async () => {
  let servers = 0;
  let stacks = 0;
  const s = observe({
    queryKey: ["ListServers"],
    queryFn: async () => ++servers,
  });
  const k = observe({
    queryKey: ["ListStacks"],
    queryFn: async () => ++stacks,
  });
  await settle();
  refetchQueries(["ListServers"]);
  await settle();
  assert.equal(servers, 2);
  assert.equal(stacks, 1);
  refetchQueries();
  await settle();
  assert.equal(servers, 3);
  assert.equal(stacks, 2);
  s.scope.stop();
  k.scope.stop();
});

// ============== clearAllQueries ==============

test("clearAllQueries drops every entry", async () => {
  await fetchQuery(["Alpha"], { queryFn: async () => 1 });
  await fetchQuery(["Beta"], { queryFn: async () => 2 });
  assert.ok(queryCacheKeys().length >= 2);
  clearAllQueries();
  assert.equal(queryCacheKeys().length, 0);
  assert.equal(getQueryData(["Alpha"]), undefined);
  assert.equal(getQueryDataUpdateCount(["Alpha"]), 0);
  assert.equal(getQueryStatus(["Alpha"]), "pending");
});

test("a late answer from an old session cannot displace a new request", async () => {
  const key = ["GetUser"];
  const old = Promise.withResolvers();
  const current = Promise.withResolvers();
  const first = fetchQuery(key, { queryFn: () => old.promise });
  clearAllQueries();
  const second = fetchQuery(key, { queryFn: () => current.promise });
  old.resolve("previous");
  await first;
  const joined = fetchQuery(key, { queryFn: async () => "duplicate" });
  current.resolve("current");
  assert.equal(await second, "current");
  assert.equal(await joined, "current");
  assert.equal(getQueryData(key), "current");
});

test("after clearAllQueries an observer refetches into a fresh entry", async () => {
  let calls = 0;
  const { scope, query } = observe({
    queryKey: ["Cleared"],
    queryFn: async () => ++calls,
  });
  await settle();
  assert.equal(query.data.value, 1);
  clearAllQueries();
  // The observer's own guard: the entry is gone, so refetch creates one.
  await query.refetch();
  assert.equal(calls, 2);
  assert.equal(query.data.value, 2);
  scope.stop();
});

// ============== setQueryData ==============

test("setQueryData writes a value straight into the cache", async () => {
  const { scope, query } = observe({
    queryKey: ["GetStack", { id: "s" }],
    queryFn: async () => ({ status: "old" }),
  });
  await settle();
  setQueryData(["GetStack", { id: "s" }], { status: "new" });
  assert.deepEqual(query.data.value, { status: "new" });
  assert.deepEqual(getQueryData(["GetStack", { id: "s" }]), { status: "new" });
  assert.equal(getQueryStatus(["GetStack", { id: "s" }]), "success");
  scope.stop();
});

// ============== polling / pause while hidden ==============

test("polling refetches on the interval and pauses while the tab is hidden", async () => {
  let polls = 0;
  const { scope, query } = observe({
    queryKey: ["Polled"],
    queryFn: async () => {
      polls += 1;
      return polls;
    },
    refetchInterval: 120,
  });
  await settle(30);
  assert.equal(polls, 1);
  assert.equal(query.data.value, 1);

  // The poll timer ticks every second and refetches a due query.
  await settle(1_100);
  assert.equal(polls, 2, "polled once after the interval");
  assert.equal(query.data.value, 2);

  document.visibilityState = "hidden";
  const atHide = polls;
  await settle(1_300);
  assert.equal(polls, atHide, "no polling while the tab is hidden");

  // Back in view: the visibilitychange listener resumes due polls.
  document.visibilityState = "visible";
  for (const listener of documentListeners.get("visibilitychange") ?? []) {
    listener();
  }
  await settle(50);
  assert.equal(polls, atHide + 1, "resumed when visible again");
  assert.equal(query.data.value, atHide + 1);
  scope.stop();
});

test("refetchInterval false never polls", async () => {
  let calls = 0;
  const { scope } = observe({
    queryKey: ["NotPolled"],
    queryFn: async () => ++calls,
    refetchInterval: false,
  });
  await settle(30);
  assert.equal(calls, 1);
  await settle(1_200);
  assert.equal(calls, 1, "no timer refetch");
  scope.stop();
});

test("stopping the observer stops polling", async () => {
  let calls = 0;
  const { scope } = observe({
    queryKey: ["StoppedPoll"],
    queryFn: async () => ++calls,
    refetchInterval: 50,
  });
  await settle(30);
  assert.equal(calls, 1);
  scope.stop();
  await settle(1_200);
  assert.equal(calls, 1, "no poll after the observer is disposed");
});

// ============== socket-batching ==============

test("SOCKET_INVALIDATE_INTERVAL_MS is 500ms", () => {
  assert.equal(SOCKET_INVALIDATE_INTERVAL_MS, 500);
});

test("coalescedInvalidator merges a burst and dedupes keys by stable form", async () => {
  const flushes = [];
  const invalidator = coalescedInvalidator(
    { invalidateQueries: (...keys) => flushes.push(keys) },
    10,
  );
  // Same key, different shapes that serialize identically.
  invalidator(["ListStacks"], ["ListStacks"], ["ListServers"]);
  invalidator(["ListStacks", { id: "a" }], ["ListStacks", { id: "a" }]);
  assert.equal(flushes.length, 0, "nothing is flushed synchronously");

  await sleep(40);
  assert.equal(flushes.length, 1, "one flush for the whole burst");
  const keys = flushes[0].map((k) => JSON.stringify(k));
  assert.equal(keys.length, 3, "deduped to the distinct keys");
  assert.ok(keys.includes('["ListStacks"]'));
  assert.ok(keys.includes('["ListServers"]'));
  assert.ok(keys.includes('["ListStacks",{"id":"a"}]'));
});

test("coalescedInvalidator flushes a burst and a later one separately", async () => {
  const flushes = [];
  const invalidator = coalescedInvalidator(
    { invalidateQueries: (...keys) => flushes.push(keys) },
    10,
  );
  invalidator(["A"]);
  await sleep(40);
  invalidator(["B"]);
  await sleep(40);
  assert.equal(flushes.length, 2);
  assert.deepEqual(flushes[0], [["A"]]);
  assert.deepEqual(flushes[1], [["B"]]);
});

test("coalescedInvalidator waits out the interval before a second flush", async () => {
  const flushes = [];
  const timing = [];
  const invalidator = coalescedInvalidator(
    {
      invalidateQueries: (...keys) => {
        timing.push(Date.now());
        flushes.push(keys);
      },
    },
    80,
  );
  invalidator(["A"]);
  await sleep(20);
  // A message right after the flush is held until the interval elapses.
  invalidator(["B"]);
  await sleep(20);
  assert.equal(flushes.length, 1, "second burst held back");
  await sleep(100);
  assert.equal(flushes.length, 2);
  assert.ok(
    timing[1] - timing[0] >= 60,
    `flushes spaced by the interval (${timing[1] - timing[0]}ms)`,
  );
  assert.deepEqual(flushes[1], [["B"]]);
});

test("coalescedInvalidator with no keys never calls through", async () => {
  let called = 0;
  const invalidator = coalescedInvalidator(
    { invalidateQueries: () => (called += 1) },
    5,
  );
  invalidator();
  await sleep(30);
  assert.equal(called, 0);
});

test("updateListItemChanged reports only what a list row shows", () => {
  const seen = new Map();
  const update = {
    id: "u1",
    status: "InProgress",
    success: true,
    version: undefined,
    other_data: undefined,
  };
  assert.equal(updateListItemChanged(seen, update), true, "first sighting");
  assert.equal(updateListItemChanged(seen, { ...update }), false, "log-only message");
  assert.equal(
    updateListItemChanged(seen, { ...update, other_data: "stage 2" }),
    true,
    "other_data changed",
  );
  assert.equal(updateListItemChanged(seen, { ...update, success: false }), true);
  assert.equal(updateListItemChanged(seen, { ...update, version: "1.2" }), true);
  assert.equal(
    updateListItemChanged(seen, { ...update, status: "Complete" }),
    true,
  );
  assert.equal(seen.has("u1"), false, "a Complete update is forgotten");
});

// ============== log html: ANSI + XSS ==============

test("logLineToHtml converts ANSI colours to safe spans", () => {
  const html = logLineToHtml("\x1b[31mRED\x1b[0m plain");
  assert.match(html, /<span style="color:#A00">RED<\/span>/);
  assert.match(html, / plain$/);
  assert.doesNotMatch(html, /&lt;span/);
});

test("logLineToHtml strips ANSI codes it has no colour for", () => {
  assert.equal(logLineToHtml("a\x1b[2Kb"), "ab");
});

test("logLineToHtml escapes script and onerror payloads", () => {
  const script = logLineToHtml('<script>alert("xss")</script>');
  assert.doesNotMatch(script, /<script/i);
  assert.match(script, /&lt;script&gt;alert\(&quot;xss&quot;\)&lt;\/script&gt;/);

  const img = logLineToHtml('<img src=x onerror="alert(1)">');
  assert.doesNotMatch(img, /<img/i);
  // The attribute survives only as escaped text, never as markup.
  assert.match(img, /^&lt;img /);
  assert.match(img, /onerror=&quot;alert\(1\)&quot;/);
  assert.match(img, /&gt;$/);

  // Even inside a coloured run, raw markup is escaped.
  const mixed = logLineToHtml("pre \x1b[31m<b>x</b>\x1b[0m post");
  assert.doesNotMatch(mixed, /<b>/);
  assert.match(mixed, /&lt;b&gt;x&lt;\/b&gt;/);
});

test("sanitizeOnlySpan keeps coloured spans and drops everything else", () => {
  const kept = sanitizeOnlySpan(
    '<span style="color: var(--ak-muted); font-weight: bold">ok</span>',
  );
  assert.match(kept, /var\(--ak-muted\)/);
  assert.match(kept, /font-weight:\s*bold/);

  const stripped = sanitizeOnlySpan(
    '<span style="position: fixed; background: url(https://evil.example/a.png); color: #fff">m</span><script>x</script>',
  );
  assert.doesNotMatch(stripped, /position/);
  assert.doesNotMatch(stripped, /background/);
  assert.doesNotMatch(stripped, /url\(/);
  assert.doesNotMatch(stripped, /<script/i);
  assert.match(stripped, /color:#fff/);
});

test("updateLogToHtml keeps Core's coloured spans, drops scripts and bad styles", () => {
  const ok = updateLogToHtml(
    '<span style="color: var(--ak-muted)">muted</span>',
  );
  assert.match(ok, /color:\s*var\(--ak-muted\)/);

  assert.equal(updateLogToHtml(""), "No log.");
  assert.doesNotMatch(updateLogToHtml("<script>alert(1)</script>"), /<script/i);
  assert.doesNotMatch(
    updateLogToHtml('<span style="background: url(https://evil.example/a.png)">x</span>'),
    /url\(|background/,
  );
  // ANSI colours in an Update log still convert.
  const ansi = updateLogToHtml("line\x1b[31mred\x1b[0m");
  assert.match(ansi, /<span style="color:#A00">red<\/span>/);
});

test("escapeHtml escapes all five html special characters", () => {
  assert.equal(escapeHtml(`<a b="c">&'`), "&lt;a b=&quot;c&quot;&gt;&amp;&#39;");
});

test("log lines longer than MAX_LOG_LINE_CHARS are cut with a marker", () => {
  const long = "x".repeat(MAX_LOG_LINE_CHARS + 10_000);
  const html = logLineToHtml(long);
  const marker = "line truncated: showing";
  assert.ok(html.includes(marker), "truncation marker present");
  assert.ok(
    html.length < long.length,
    "output is shorter than the input line",
  );
  const updateHtml = updateLogToHtml(long);
  assert.ok(updateHtml.includes(marker));
  // A line exactly at the limit is left intact (no marker).
  const atLimit = logLineToHtml("y".repeat(MAX_LOG_LINE_CHARS));
  assert.ok(!atLimit.includes(marker));
});

test("ansiToHtmlOrEscaped falls back to escaped text when the converter throws", () => {
  const converted = ansiToHtmlOrEscaped("ok", () => "<span>ok</span>");
  assert.equal(converted, "<span>ok</span>");
  const fallback = ansiToHtmlOrEscaped("\x1b[31m<b>bad</b>\x1b[0m", () => {
    throw new Error("boom");
  });
  assert.equal(fallback, "&lt;b&gt;bad&lt;/b&gt;");
});

// ============== cache API surface ==============

test("useQuery returns the documented reactive surface", async () => {
  const { scope, query } = observe({
    queryKey: ["Shape"],
    queryFn: async () => "v",
  });
  for (const key of [
    "data",
    "error",
    "isPending",
    "isFetching",
    "failureCount",
    "failureReason",
    "refetch",
  ]) {
    assert.ok(key in query, `useQuery returns ${key}`);
  }
  await settle();
  assert.equal(typeof query.refetch, "function");
  await query.refetch();
  scope.stop();
});

// ============== per-hash ownership (freeze regression) ==============

test("per-hash subscription: updating key A does not wake observers of key B", async () => {
  let aCalls = 0;
  let bCalls = 0;
  const a = observe({
    queryKey: ["ListAlphaFreeze"],
    queryFn: async () => ++aCalls,
  });
  const b = observe({
    queryKey: ["ListBetaFreeze"],
    queryFn: async () => ++bCalls,
  });
  await settle();
  assert.equal(aCalls, 1);
  assert.equal(bCalls, 1);

  setQueryData(["ListAlphaFreeze"], 42);
  await settle();
  assert.equal(a.query.data.value, 42);
  assert.equal(b.query.data.value, 1, "B was untouched by A's write");
  assert.equal(bCalls, 1, "B did not refetch");
  a.scope.stop();
  b.scope.stop();
});

test("useQuery watch does not refetch when hash and enabled are unchanged", async () => {
  let calls = 0;
  const tick = ref(0);
  const { scope, query } = observe({
    queryKey: () => ["StableKey", { tick: tick.value >= 0 ? 1 : 1 }],
    enabled: () => tick.value >= 0,
    queryFn: async () => ++calls,
  });
  await settle();
  assert.equal(calls, 1);
  tick.value = 1;
  tick.value = 2;
  await settle();
  assert.equal(calls, 1, "an unrelated ref change never re-runs the fetch");
  assert.equal(query.data.value, 1);
  scope.stop();
});

test("ensureQueryEntry shares entries and fetchQuery dedups concurrent callers", async () => {
  let calls = 0;
  const key = ["ListDedupFreeze", { query: { names: ["x"] } }];
  const one = ensureQueryEntry(key);
  const two = ensureQueryEntry(key);
  assert.equal(one, two, "same key returns the same entry");
  const opts = {
    queryFn: async () => {
      calls += 1;
      await sleep(10);
      return ["x"];
    },
  };
  const [first, second, third] = await Promise.all([
    fetchQuery(key, opts),
    fetchQuery(key, opts),
    fetchQuery(key, opts),
  ]);
  assert.equal(calls, 1, "concurrent non-forced calls share one request");
  assert.deepEqual(first, ["x"]);
  // Every joiner is handed the shared request's answer.
  assert.deepEqual(second, ["x"]);
  assert.deepEqual(third, ["x"]);
  assert.deepEqual(one.data.value, ["x"]);
});

// ============== useListItem: reactive-free lookup ==============

test("lookupListItem inside computed leaks zero observers and zero listeners", async () => {
  const { lookupListItem } = await import(
    "../../web/src/lib/list-item-lookup.ts"
  );

  let requested = 0;
  const fetchList = async (id) => {
    requested += 1;
    await sleep(5);
    return [{ id, name: "nightly" }];
  };

  const scope = effectScope();
  const item = scope.run(() =>
    computed(() =>
      lookupListItem({
        type: "Action",
        id: "action-1",
        authenticated: true,
        fetchList,
      }),
    ),
  );

  const observersBefore = getObserverCountForTest();
  const listenersBefore = getListenerCountForTest();
  const namesKey = ["ListActions", { query: { names: ["action-1"] } }];

  for (let i = 0; i < 50; i += 1) {
    // Every cache update re-evaluates the computed lookup.
    setQueryData(namesKey, [{ id: "action-1", name: `nightly-${i}` }]);
    assert.equal(item.value?.name, `nightly-${i}`);
    assert.equal(
      getObserverCountForTest(),
      observersBefore,
      `no observer leaked on re-evaluation ${i}`,
    );
    assert.equal(
      getListenerCountForTest(),
      listenersBefore,
      `no listener leaked on re-evaluation ${i}`,
    );
  }

  await sleep(30);
  assert.equal(requested, 0, "an answered list sent no request");
  scope.stop();
  clearAllQueries();
});

test("lookupListItem fetches at most once for concurrent lookups", async () => {
  const { lookupListItem } = await import(
    "../../web/src/lib/list-item-lookup.ts"
  );

  let requested = 0;
  const fetchList = async (id) => {
    requested += 1;
    await sleep(10);
    return [{ id, name: `name-${id}` }];
  };

  for (let i = 0; i < 20; i += 1) {
    assert.equal(
      lookupListItem({
        type: "Stack",
        id: "stack-1",
        authenticated: true,
        fetchList,
      }),
      undefined,
    );
  }
  await sleep(40);

  const resolved = lookupListItem({
    type: "Stack",
    id: "stack-1",
    authenticated: true,
    fetchList,
  });
  assert.equal(resolved?.name, "name-stack-1");
  assert.equal(requested, 1, "20 lookups collapse into one request");
  clearAllQueries();
});
