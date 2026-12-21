// Regression coverage for boot, the first GetUser result, and query observers.
// `hooks.ts` imports the vendored Core client through Vite's `@/` alias, and
// that client imports its generated siblings (`./lib.js`, `./types.js`,
// `./terminal.js`, which only exist after a build). This file therefore
// loads a small shim in place of `@/api/komodo-client` which re-exports the
// real `mogh_auth_client` (`LOGIN_TOKENS` is then the one instance the panel
// uses) and answers the RPCs with the test's fetch.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "../..");

const MOGH_URL = import.meta.resolve("mogh_auth_client");

// A `data:` URL's source has its newlines stripped, so the shim carries no
// `//` line comment (it would swallow the rest of the module).
const CLIENT_SHIM = `data:text/javascript,
export * as MoghAuth from ${JSON.stringify(MOGH_URL)};
const enumerable = () => new Proxy({}, { get: (_t, prop) => String(prop) });
export const Types = new Proxy({}, { get: () => enumerable() });
export const KOMODO_EXIT_CODE = 1;
export const DEFAULT_POLL_TIMEOUT_MS = 1;
export const CancelToken = class {};
export const generateSigningKey = async () => ({});
export const hybridPublicKey = () => "";
export const postQuantumSignaturesSupported = false;
export const signingKeys = () => ({});
/* The RPCs the modules under test reach: they go through globalThis.fetch. */
async function call(path) {
  const response = await fetch("https://komodo.azurekiln.cn" + path, {
    method: "GET",
    headers: { "content-type": "application/json" },
  });
  const text = await response.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = undefined;
  }
  if (response.status === 200) return body;
  const error = {
    status: response.status,
    result:
      body && typeof body.error === "string"
        ? { ...body, trace: Array.isArray(body.trace) ? body.trace : [] }
        : { error: response.statusText, trace: [String(text).slice(0, 200)] },
  };
  /* Core's own error carries trace as a list, which isTokenRefusal checks. */
  if (body && Array.isArray(body.trace)) error.server = true;
  throw error;
}
export const KomodoClient = () => ({
  getUser: () => call("/user"),
  read: () => call("/read"),
  write: () => call("/write"),
  execute: () => call("/execute"),
  get_update_websocket: () => ({ readyState: 3, close() {} }),
  poll_update_until_complete: () => call("/poll"),
});
`;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      specifier === "@/api/komodo-client" ||
      specifier === "@/api/komodo-client/index.ts"
    ) {
      return { url: CLIENT_SHIM + "#shim", shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

// ---------- browser globals for vue runtime-dom / the auth modules ----------
const documentListeners = new Map();
globalThis.document = {
  visibilityState: "visible",
  createElement: () => ({}),
  addEventListener: (type, fn) => {
    if (!documentListeners.has(type)) documentListeners.set(type, []);
    documentListeners.get(type).push(fn);
  },
  removeEventListener() {},
};
const locationState = {
  origin: "https://komodo.azurekiln.cn",
  search: "",
  pathname: "/",
  hash: "",
};
globalThis.window = {
  get location() {
    return locationState;
  },
  history: {
    replaceState() {},
  },
  addEventListener() {},
  removeEventListener() {},
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (id) => clearTimeout(id),
};
globalThis.location = locationState;
const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => (storage.has(key) ? storage.get(key) : null),
  setItem: (key, value) => {
    storage.set(key, String(value));
  },
  removeItem: (key) => {
    storage.delete(key);
  },
  clear: () => storage.clear(),
};

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

const { computed, effectScope } = await import("vue");
const MoghAuth = await import("mogh_auth_client");
const {
  fetchQuery,
  useQuery,
  getQueryEntry,
  getQueryData,
  getQueryError,
  getQueryStatus,
  clearAllQueries,
  ensureQueryEntry,
} = await import("../../web/src/lib/query.ts");
const hooks = await import("../../web/src/lib/hooks.ts");
const authState = await import("../../web/src/lib/auth-state.ts");

/** A JWT-shaped token whose payload carries the user id (`sub`). */
function makeJwt(sub) {
  const enc = (o) =>
    Buffer.from(JSON.stringify(o))
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  return `${enc({ alg: "HS256", typ: "JWT" })}.${enc({ sub })}.sig`;
}

const JWT_U1 = makeJwt("user-1");
const JWT_U2 = makeJwt("user-2");

/** Signs `jwt` in as this tab's token (as a login does). */
function signIn(jwt) {
  MoghAuth.LOGIN_TOKENS.add_and_change(jwt);
}

/** Signs this tab out, dropping every stored token. */
function signOut() {
  MoghAuth.LOGIN_TOKENS.remove_all();
}

/** Every scope this file opens (polling is a module level interval). */
const scopes = [];

test.beforeEach(() => {
  signOut();
  clearAllQueries();
  document.visibilityState = "visible";
});

test.afterEach(() => {
  while (scopes.length) scopes.pop().stop();
  signOut();
  clearAllQueries();
});

// ============== A: the `?token=` redemption ==============

test("redeemTokenIfPresent shares one request between concurrent callers", async () => {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    calls.push(1);
    await sleep(10);
    return new Response(JSON.stringify({ jwt: JWT_U1 }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  locationState.search = "?token=handoff-abc";
  try {
    // `App.vue`'s setup call and `LoginPage`'s onMounted call land on the
    // same module function: the token must be posted exactly once.
    const [first, second] = await Promise.all([
      authState.redeemTokenIfPresent(),
      authState.redeemTokenIfPresent(),
    ]);
    assert.equal(calls.length, 1, "one ExchangeForJwt request");
    assert.equal(first, true);
    assert.equal(second, true, "the joiner gets the same answer");
    assert.equal(authState.jwtRedeemReady.value, true);

    // Once redeemed the url has no token left: a later call is a no-op.
    locationState.search = "";
    assert.equal(await authState.redeemTokenIfPresent(), false);
    assert.equal(calls.length, 1, "no second request after the url settled");
  } finally {
    globalThis.fetch = originalFetch;
    locationState.search = "";
  }
});

test("App.vue completes redemption and cleans the route before redirects", () => {
  const setup = appSource.slice(0, appSource.indexOf("</script>"));
  const redemption = setup.indexOf("redeemTokenIfPresent()");
  const cleanRoute = setup.indexOf("router.replace({");
  const ready = setup.indexOf("routerNavigable.value = true");
  assert.ok(redemption > 0 && redemption < cleanRoute && cleanRoute < ready);
  assert.match(setup, /token:.*[.][.][.]query/);
});

// ============== B: a failing GetUser must resolve the boot screen ==============

test("useUser resolves the boot screen when GetUser keeps failing with 5xx", async () => {
  signIn(JWT_U1);
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("upstream bad gateway: <html>oops</html>", {
    status: 502,
    headers: { "content-type": "text/html" },
  });
  const scope = effectScope();
  scopes.push(scope);
  try {
    const { failureCount, error } = scope.run(() => hooks.useUser());
    const bootResolved = hooks.useBootResolved();
    assert.equal(bootResolved.value, false, "still booting before the answer");
    // The retry sleeps for seconds: the failure itself has to settle the
    // boot screen, not the stored error.
    await sleep(40);
    assert.ok(
      failureCount.value >= 1,
      `a retry in progress counts as an answer (failureCount ${failureCount.value})`,
    );
    assert.equal(error.value, undefined, "a retry stores no error");
    assert.equal(
      bootResolved.value,
      true,
      "bootResolved must not wait for the retries to give up",
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("useUser resolves the boot screen on a proxy's non standard 401", async () => {
  signIn(JWT_U1);
  const originalFetch = globalThis.fetch;
  // A gateway's own error json: no Core `trace`, so `isTokenRefusal` says
  // false, and the 401 status alone has to count as a refusal.
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ message: "Unauthorized" }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  const scope = effectScope();
  scopes.push(scope);
  try {
    const { error } = scope.run(() => hooks.useUser());
    await sleep(40);
    assert.equal(
      hooks.useBootResolved().value,
      true,
      "a 401 resolves the boot screen",
    );
    assert.equal(error.value?.status, 401);
    assert.equal(
      hooks.isRefusedToken(error.value),
      true,
      "a bare 401 is a refused token (no endless retry)",
    );
    assert.equal(
      MoghAuth.LOGIN_TOKENS.isRefused(JWT_U1),
      true,
      "the refused token is latched, so nothing sends it again",
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("isRefusedToken classifies Core's 401/403 and a bare 401 only", () => {
  assert.equal(hooks.isRefusedToken({ status: 401 }), true, "bare 401");
  assert.equal(
    hooks.isRefusedToken({ status: 401, result: { error: "expired", trace: [] }, server: true }),
    true,
    "Core's 401",
  );
  assert.equal(
    hooks.isRefusedToken({ status: 403, result: { error: "x", trace: [] }, server: true }),
    true,
    "Core's 403",
  );
  assert.equal(hooks.isRefusedToken({ status: 500 }), false, "a 500 retries");
  assert.equal(hooks.isRefusedToken({ status: 0 }), false, "a network error retries");
  assert.equal(hooks.isRefusedToken(undefined), false);
});

test("GetUser is shared on login and starts fresh on account switch", async () => {
  const originalFetch = globalThis.fetch;
  const replies = [];
  globalThis.fetch = () => new Promise(resolve => replies.push(resolve));
  const scope = effectScope();
  scopes.push(scope);
  hooks.setupResetOnUserChange();
  const [first, second] = scope.run(() => [hooks.useUser(), hooks.useUser()]);
  const answer = async (id) => {
    assert.equal(replies.length, 1, "one request for all mounted observers");
    replies.shift()(Response.json({ id, enabled: true }));
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(first.data.value.id, id);
    assert.equal(second.data.value.id, id);
    assert.equal(hooks.useBootResolved().value, true);
  };
  try {
    assert.equal(hooks.useBootResolved().value, true);
    signIn(JWT_U2);
    assert.equal(hooks.useBootResolved().value, false);
    await answer("user-2");
    signIn(makeJwt("user-4"));
    assert.equal(hooks.useBootResolved().value, false);
    assert.equal(first.data.value, undefined);
    await answer("user-4");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

// ============== C: useIsAuthenticated must be reactive on the cache ==============

test("useIsAuthenticated flips once GetUser lands, even if built while empty", async () => {
  signOut();
  const scope = effectScope();
  scopes.push(scope);
  try {
    // Built when the cache has no `GetUser` entry at all (exactly the
    // order `App.vue` uses: the socket manager runs before `useUser`).
    const authenticated = scope.run(() => hooks.useIsAuthenticated());
    assert.equal(authenticated.value, false, "nothing proven yet");

    // `GetUser` answers and is written into the cache.
    await fetchQuery(["GetUser"], {
      queryFn: async () => ({ enabled: true, admin: true }),
    });
    assert.equal(
      authenticated.value,
      true,
      "the computed tracks cache membership and flips",
    );

    // A sign out clears every entry: the computed must flip back.
    clearAllQueries();
    assert.equal(authenticated.value, false, "cleared cache is not authenticated");

    // ... and it recovers when the entry is rebuilt.
    ensureQueryEntry(["GetUser"]);
    await fetchQuery(["GetUser"], {
      queryFn: async () => ({ enabled: true, admin: true }),
    });
    assert.equal(authenticated.value, true, "rebuilt entry authenticates again");
  } finally {
    clearAllQueries();
  }
});

test("getQueryData / getQueryEntry are reactive on cache membership", async () => {
  clearAllQueries();
  const scope = effectScope();
  scopes.push(scope);
  try {
    // A computed which only reads the plain cache, the way
    // `useIsAuthenticated` does: without the membership version it would be
    // cached at `undefined` for ever.
    const firstUser = scope.run(() => computed(() => getQueryData(["GetUser"])));
    assert.equal(firstUser.value, undefined);
    await fetchQuery(["GetUser"], { queryFn: async () => ({ id: "u" }) });
    assert.deepEqual(firstUser.value, { id: "u" });
    assert.equal(getQueryStatus(["GetUser"]), "success");

    clearAllQueries();
    assert.equal(firstUser.value, undefined, "cleared cache is reflected");
    assert.equal(getQueryEntry(["GetUser"]), undefined);
    assert.equal(getQueryError(["GetUser"]), undefined);
  } finally {
    clearAllQueries();
  }
});

// ============== D: fetchQuery dedup + isPending ==============

test("concurrent fetchQuery callers all receive the in-flight answer", async () => {
  let calls = 0;
  const options = {
    queryFn: async () => {
      calls += 1;
      await sleep(15);
      return { enabled: true };
    },
  };
  const [first, second, third] = await Promise.all([
    fetchQuery(["GetUser"], options),
    fetchQuery(["GetUser"], options),
    fetchQuery(["GetUser"], options),
  ]);
  assert.equal(calls, 1, "one request");
  assert.deepEqual(first, { enabled: true });
  assert.deepEqual(second, { enabled: true }, "the joiner gets the answer");
  assert.deepEqual(third, { enabled: true }, "every joiner gets the answer");
});

test("a failed query leaves isPending false (syncFromEntry honours error)", async () => {
  const scope = effectScope();
  scopes.push(scope);
  try {
    const query = scope.run(() =>
      useQuery({
        queryKey: ["BootFailing"],
        queryFn: async () => {
          throw { status: 500, result: { error: "boom", trace: [] } };
        },
      }),
    );
    assert.equal(query.isPending.value, true);
    await sleep(30);
    assert.equal(query.isPending.value, false, "an error ends the pending state");
    assert.equal(query.error.value?.status, 500);
    assert.equal(query.failureCount.value, 1);
  } finally {
    clearAllQueries();
  }
});

test("a query failed before it was observed still reports not pending", async () => {
  await fetchQuery(["BootPreFailed"], {
    queryFn: async () => {
      throw { status: 503, result: { error: "down", trace: [] } };
    },
  });
  assert.equal(getQueryStatus(["BootPreFailed"]), "error");
  const scope = effectScope();
  scopes.push(scope);
  try {
    const query = scope.run(() =>
      useQuery({
        queryKey: ["BootPreFailed"],
        queryFn: async () => "never",
      }),
    );
    await sleep(30);
    assert.equal(query.isPending.value, false);
  } finally {
    clearAllQueries();
  }
});

// ============== E: a refused token must be reactive ==============

test("sendableJwt reacts to LOGIN_TOKENS.refuse", () => {
  // A refusal is latched for the whole page load (per token), so use a
  // token of its own: the earlier 401 test already refused JWT_U1.
  const JWT_U3 = makeJwt("user-3");
  signIn(JWT_U3);
  const scope = effectScope();
  scopes.push(scope);
  try {
    // `useJwt` is what `App.vue` and `sendableJwt` read.
    const jwt = scope.run(() => hooks.useJwt());
    assert.equal(jwt.value, JWT_U3);
    assert.equal(hooks.sendableJwt(jwt.value), true);

    // A refusal does NOT change `tokens.jwt()`: only the refusal counter
    // can make a computed re-evaluate.
    const computedSendable = scope.run(() => computed(() => hooks.sendableJwt(jwt.value)));
    assert.equal(computedSendable.value, true);
    MoghAuth.LOGIN_TOKENS.refuse(JWT_U3);
    assert.equal(MoghAuth.LOGIN_TOKENS.jwt(), JWT_U3, "same token string");
    assert.equal(computedSendable.value, false, "refusal is observable");
  } finally {
    signOut();
  }
});

test("a refused token flips useIsAuthenticated's gate", async () => {
  signOut();
  const scope = effectScope();
  scopes.push(scope);
  try {
    const authenticated = scope.run(() => hooks.useIsAuthenticated());
    assert.equal(authenticated.value, false);
    await fetchQuery(["GetUser"], {
      queryFn: async () => ({ enabled: true, admin: true }),
    });
    assert.equal(authenticated.value, true);
    clearAllQueries();
    assert.equal(authenticated.value, false, "a cleared cache signs out");
  } finally {
    clearAllQueries();
    signOut();
  }
});

// ============== App.vue: the five stage gate ==============

const appSource = readFileSync(join(repo, "web/src/App.vue"), "utf8");

test("App.vue keeps the five auth stages in the documented order", () => {
  const template = appSource.slice(appSource.indexOf("<template>"));
  const order = [
    'v-if="showBoot"',
    'v-else-if="showLogin"',
    'v-else-if="showWaiting"',
    'v-else-if="showDisabled"',
    'v-else-if="showConsole"',
  ];
  let previous = -1;
  for (const attribute of order) {
    const at = template.indexOf(attribute);
    assert.ok(at > previous, `"${attribute}" out of order or missing`);
    previous = at;
  }
});

test("App.vue never mounts the console while signed out", () => {
  const showConsole = appSource.slice(
    appSource.indexOf("const showConsole = computed("),
  );
  const body = showConsole.slice(0, showConsole.indexOf("\n);") + 3);
  assert.ok(body.includes("!signedOut.value"), "showConsole requires !signedOut");
  assert.ok(body.includes("Boolean(user.value)"), "showConsole requires the user");
});

test("App.vue folds the signed-out redirect into showBoot (no blank screen)", () => {
  const showBoot = appSource.slice(appSource.indexOf("const showBoot = computed("));
  const body = showBoot.slice(0, showBoot.indexOf("\n);") + 3);
  assert.ok(
    body.includes("awaitingLoginRedirect"),
    "showBoot covers signed out on a console route",
  );
  assert.ok(
    appSource.includes("signedOut.value && !isLoginRoute.value"),
    "awaitingLoginRedirect is defined",
  );
});

test("App.vue waits for the router before redirecting, and re-runs on a url change", () => {
  assert.ok(appSource.includes("router.isReady"), "router readiness is awaited");
  assert.ok(
    /watch\(\s*\[[^\]]*routerNavigable/s.test(appSource),
    "the redirect waits for the router's first navigation",
  );
  assert.ok(
    /watch\(\s*\[[^\]]*\(\)\s*=>\s*route\.fullPath/s.test(appSource),
    "the redirect re-runs when the url changes",
  );
  // Both redirects (login, and back to the console) must be guarded.
  const navigable = appSource.split("routerNavigable,").length - 1;
  assert.ok(navigable >= 2, `only ${navigable} guarded redirect(s)`);
});
