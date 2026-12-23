// Regression coverage for Komodo Core 2.4.0 session-cookie SSO redemption.
// Core returns to the panel with the JWT redeem state in a session cookie, so
// the panel posts `ExchangeForJwt` with `{}` (never a `?token=`), and uses a
// short-lived sessionStorage marker as a fallback when the callback has no
// `redeem_ready=true` query parameter.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "../..");

// ---------- browser globals ----------
const locationState = {
  origin: "https://panel.example",
  search: "",
  pathname: "/login",
  hash: "",
  href: "https://panel.example/login",
  replaced: undefined,
};
const replaceCalls = [];
globalThis.location = locationState;
const sessionMap = new Map();
globalThis.sessionStorage = {
  getItem: (key) => (sessionMap.has(key) ? sessionMap.get(key) : null),
  setItem: (key, value) => sessionMap.set(key, String(value)),
  removeItem: (key) => sessionMap.delete(key),
  clear: () => sessionMap.clear(),
};
globalThis.window = {
  get location() {
    return locationState;
  },
  sessionStorage: globalThis.sessionStorage,
  history: {
    replaceState(_state, _title, url) {
      replaceCalls.push(url);
      locationState.replaced = url;
      const path = url.split(/[?#]/)[0];
      const q = url.indexOf("?");
      const h = url.indexOf("#");
      const after = q === -1 ? "" : (h === -1 ? url.slice(q) : url.slice(q, h));
      locationState.pathname = path;
      locationState.search = after;
      locationState.hash = h === -1 ? "" : url.slice(h);
      locationState.href = `${locationState.origin}${path}${after}${locationState.hash}`;
    },
  },
  addEventListener() {},
  removeEventListener() {},
};
globalThis.document = {
  visibilityState: "visible",
  createElement: () => ({}),
  addEventListener() {},
};
const localMap = new Map();
globalThis.localStorage = {
  getItem: (key) => (localMap.has(key) ? localMap.get(key) : null),
  setItem: (key, value) => localMap.set(key, String(value)),
  removeItem: (key) => localMap.delete(key),
  clear: () => localMap.clear(),
};

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

// Every test imports a fresh module instance so the module-level `jwtRedeemReady`
// and `redeemInFlight` start from the url / marker of that test.
const authModulePath = new URL("../../web/src/lib/auth-state.ts", import.meta.url).href;
const { LOGIN_TOKENS } = await import("mogh_auth_client");
const MoghAuth = await import("mogh_auth_client");

let instanceCounter = 0;
async function freshAuth({ search = "", pathname = "/login", hash = "", session = null } = {}) {
  instanceCounter += 1;
  locationState.pathname = pathname;
  locationState.search = search;
  locationState.hash = hash;
  locationState.href = `${locationState.origin}${pathname}${search}${hash}`;
  locationState.replaced = undefined;
  replaceCalls.length = 0;
  sessionMap.clear();
  if (session !== null) sessionMap.set("ak_external_login_pending", JSON.stringify(session));
  return await import(`${authModulePath}?sso=${instanceCounter}`);
}

/** Fake fetch that records requests and answers ExchangeForJwt. */
function stubFetch(handler) {
  const calls = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init: init ?? {}, body: init?.body === undefined ? undefined : JSON.parse(init.body) });
    return handler(calls.length, url, init);
  };
  return {
    calls,
    restore: () => {
      globalThis.fetch = original;
    },
  };
}

const okJwt = { jwt: "header.eyJzdWIiOiJ1c2VyLTEifQ.sig" };
const jwtOk = () =>
  new Response(JSON.stringify(okJwt), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
const exchangeError = (message = "Session expired or invalid") =>
  new Response(JSON.stringify({ error: message }), {
    status: 401,
    headers: { "content-type": "application/json" },
  });

test.beforeEach(() => {
  LOGIN_TOKENS.remove_all();
  clearAllQueries?.();
});
test.afterEach(() => {
  LOGIN_TOKENS.remove_all();
  sessionMap.clear();
});
function clearAllQueries() {}

// ============== A: when to redeem ==============

test("redeem_ready=true posts ExchangeForJwt with a strictly empty body", async () => {
  const auth = await freshAuth({
    search: "?redeem_ready=true&backto=%2Fservers&keep=1",
    hash: "#top",
  });
  assert.equal(auth.jwtRedeemReady.value, false, "boot screen stays up during redemption");
  const fetch = stubFetch(() => jwtOk());
  try {
    assert.equal(await auth.redeemTokenIfPresent(), true);
    assert.equal(fetch.calls.length, 1);
    assert.equal(fetch.calls[0].url, "https://panel.example/auth/login/ExchangeForJwt");
    assert.deepEqual(fetch.calls[0].body, {}, "ExchangeForJwt takes no fields");
    assert.equal(fetch.calls[0].init.redirect, "error");
    assert.equal(MoghAuth.LOGIN_TOKENS.jwt(), okJwt.jwt);
    assert.equal(auth.authError.value, undefined);
    assert.equal(auth.jwtRedeemReady.value, true);
    assert.equal(
      locationState.replaced,
      "/login?backto=%2Fservers&keep=1#top",
      "redeem_ready removed, backto / other query / hash kept",
    );
  } finally {
    fetch.restore();
  }
});

test("redeem_ready with a fresh marker clears the marker after redeeming", async () => {
  const auth = await freshAuth({
    search: "?redeem_ready=true&backto=%2Fservers",
    session: { at: Date.now() - 1000 },
  });
  assert.equal(auth.jwtRedeemReady.value, false);
  assert.equal(sessionMap.has("ak_external_login_pending"), false, "marker consumed at module load");
  const fetch = stubFetch(() => jwtOk());
  try {
    assert.equal(await auth.redeemTokenIfPresent(), true);
    assert.equal(fetch.calls.length, 1);
    assert.equal(await auth.redeemTokenIfPresent(), false);
    assert.equal(fetch.calls.length, 1, "no extra exchange on a later call or reload");
  } finally {
    fetch.restore();
  }
});

test("marker alone (no query params) redeems once and clears the marker", async () => {
  const auth = await freshAuth({
    session: { at: Date.now() - 10_000 },
  });
  assert.equal(auth.jwtRedeemReady.value, false);
  assert.equal(sessionMap.has("ak_external_login_pending"), false, "consumed once at module load");
  const fetch = stubFetch(() => jwtOk());
  try {
    assert.equal(await auth.redeemTokenIfPresent(), true);
    assert.deepEqual(fetch.calls[0].body, {});
    assert.equal(sessionMap.has("ak_external_login_pending"), false, "marker read once and cleared");
    assert.equal(await auth.redeemTokenIfPresent(), false, "no loop on a second call");
    assert.equal(fetch.calls.length, 1);
  } finally {
    fetch.restore();
  }
});

test("an expired marker does not redeem", async () => {
  const auth = await freshAuth({
    session: { at: Date.now() - 11 * 60 * 1000 },
  });
  assert.equal(auth.jwtRedeemReady.value, true);
  assert.equal(sessionMap.has("ak_external_login_pending"), false, "stale marker cleared");
  const fetch = stubFetch(() => jwtOk());
  try {
    assert.equal(await auth.redeemTokenIfPresent(), false);
    assert.equal(fetch.calls.length, 0);
  } finally {
    fetch.restore();
  }
});

test("login_error wins over both redeem_ready=true and a fresh marker", async () => {
  for (const search of [
    "?login_error=expired%20session&disableAutoLogin=true",
    "?login_error=expired%20session&redeem_ready=true&disableAutoLogin=true",
  ]) {
    const auth = await freshAuth({
      search,
      session: { at: Date.now() - 1000 },
    });
    assert.equal(auth.jwtRedeemReady.value, true, `${search} shows login`);
    const fetch = stubFetch(() => jwtOk());
    try {
      assert.equal(await auth.redeemTokenIfPresent(), false);
      assert.equal(fetch.calls.length, 0, `${search} does not redeem`);
      assert.equal(sessionMap.has("ak_external_login_pending"), false, "login_error consumed the marker");
    } finally {
      fetch.restore();
    }
  }
});

test("marker-triggered 401 shows authError and requests only once", async () => {
  const auth = await freshAuth({ session: { at: Date.now() - 1000 } });
  const fetch = stubFetch(() =>
    exchangeError("Authentication steps must be completed before JWT can be retrieved"),
  );
  try {
    assert.equal(await auth.redeemTokenIfPresent(), false);
    assert.equal(fetch.calls.length, 1, "one request, no retry loop");
    assert.match(String(auth.authError.value), /Authentication steps/i);
    assert.equal(auth.jwtRedeemReady.value, true);
    assert.equal(await auth.redeemTokenIfPresent(), false);
    assert.equal(fetch.calls.length, 1);
  } finally {
    fetch.restore();
  }
});

test("totp or passkey in the url suppresses session-cookie redemption", async () => {
  for (const search of [
    "?totp=true",
    `?passkey=${encodeURIComponent(JSON.stringify({ publicKey: { challenge: "AAAA" } }))}`,
  ]) {
    const auth = await freshAuth({ search });
    assert.equal(auth.jwtRedeemReady.value, true, `${search} shows login instead of boot`);
    const fetch = stubFetch(() => jwtOk());
    try {
      assert.equal(await auth.redeemTokenIfPresent(), false, `${search} does not redeem`);
      assert.equal(fetch.calls.length, 0);
    } finally {
      fetch.restore();
    }
  }
});

test("?token= is ignored: ExchangeForJwt never accepts a token", async () => {
  const auth = await freshAuth({ search: "?token=old-handoff-token" });
  assert.equal(auth.jwtRedeemReady.value, true);
  const fetch = stubFetch(() => jwtOk());
  try {
    assert.equal(await auth.redeemTokenIfPresent(), false);
    assert.equal(fetch.calls.length, 0);
    assert.equal(locationState.replaced, undefined, "no url rewrite");
  } finally {
    fetch.restore();
  }
});

// ============== B: failure, concurrency, existing JWT ==============

test("a failed redemption clears the trigger and exposes authError without looping", async () => {
  const auth = await freshAuth({ search: "?redeem_ready=true&backto=%2Fservers" });
  const fetch = stubFetch(() => exchangeError());
  try {
    assert.equal(await auth.redeemTokenIfPresent(), false);
    assert.match(String(auth.authError.value), /Session expired/i);
    assert.equal(auth.jwtRedeemReady.value, true);
    assert.equal(locationState.replaced, "/login?backto=%2Fservers", "trigger removed from url");
    assert.equal(await auth.redeemTokenIfPresent(), false);
    assert.equal(fetch.calls.length, 1, "no retry loop");
  } finally {
    fetch.restore();
  }
});

test("concurrent callers share one ExchangeForJwt request", async () => {
  const auth = await freshAuth({ search: "?redeem_ready=true" });
  const fetch = stubFetch(async () => {
    await sleep(15);
    return jwtOk();
  });
  try {
    const [first, second] = await Promise.all([
      auth.redeemTokenIfPresent(),
      auth.redeemTokenIfPresent(),
    ]);
    assert.equal(fetch.calls.length, 1);
    assert.equal(first, true);
    assert.equal(second, true);
  } finally {
    fetch.restore();
  }
});

test("a redemption failure never clears an existing usable JWT", async () => {
  const existing = "header.eyJzdWIiOiJvbGQtdXNlciJ9.sig";
  LOGIN_TOKENS.add_and_change(existing);
  const auth = await freshAuth({
    search: "?redeem_ready=true",
    session: { at: Date.now() - 1000 },
  });
  const fetch = stubFetch(() => exchangeError());
  try {
    assert.equal(await auth.redeemTokenIfPresent(), false);
    assert.equal(MoghAuth.LOGIN_TOKENS.jwt(), existing, "the old JWT is still there");
  } finally {
    fetch.restore();
  }
});

// ============== C: TOTP / passkey from the callback url ==============

test("totp=true sets totpPending and cleans the url and route", async () => {
  const auth = await freshAuth({
    search: "?totp=true&backto=%2Fservers&keep=1",
    hash: "#x",
  });
  assert.equal(auth.totpPending.value, true);
  assert.equal(auth.passkeyPending.value, false);
  assert.equal(auth.jwtRedeemReady.value, true);
  const appSource = readFileSync(join(repo, "web/src/App.vue"), "utf8");
  for (const key of ["redeem_ready", "totp", "passkey"]) {
    assert.ok(appSource.includes(`"${key}" in route.query`), `route checks ${key}`);
  }
  assert.match(appSource, /\.\.\.query \} = route\.query/);
  assert.match(appSource, /router\.replace\(\{ path: route\.path, query, hash: route\.hash \}\)/);
});

test("passkey=<JSON> parses the challenge into passkeyPending without crashing", async () => {
  const challenge = {
    publicKey: {
      challenge: "AAAA",
      allowCredentials: [{ id: "AAAA", type: "public-key" }],
      rpId: "panel.example",
    },
  };
  const auth = await freshAuth({
    search: `?passkey=${encodeURIComponent(JSON.stringify(challenge))}&backto=%2Fservers`,
  });
  assert.equal(auth.passkeyPending.value, true);
  assert.equal(auth.totpPending.value, false);
  assert.equal(auth.authError.value, undefined);
  const prepared = auth.useAuthState().setPasskeyChallenge(challenge);
  assert.ok(prepared.publicKey.challenge instanceof ArrayBuffer);
});

test("invalid passkey JSON records an error instead of throwing", async () => {
  const auth = await freshAuth({ search: "?passkey=%7Bnot-json" });
  assert.equal(auth.passkeyPending.value, false);
  assert.equal(auth.totpPending.value, false);
  assert.equal(auth.jwtRedeemReady.value, true);
  assert.ok(auth.authError.value, "an error is reported");
});

// ============== D: no sensitive values in storage / logs / url ==============

test("the marker stores only a timestamp, never a JWT or challenge", async () => {
  const loginSource = readFileSync(join(repo, "web/src/pages/auth/LoginPage.vue"), "utf8");
  const authSource = readFileSync(join(repo, "web/src/lib/auth-state.ts"), "utf8");
  assert.ok(loginSource.includes("startExternalLogin"), "one shared external-login helper");
  assert.equal(
    (loginSource.match(/\.externalLogin\(/g) ?? []).length,
    1,
    "all externalLogin calls go through the helper",
  );
  assert.match(authSource, /sessionStorage\.setItem\([^)]*Date\.now\(\)/);
  assert.doesNotMatch(authSource, /console\.(log|info|debug|warn|error)\(/);
  assert.ok(authSource.includes("redeemTrigger"), "trigger decided once at module load");
});

test("auto_redirect is blocked after a redemption or passkey failure", () => {
  const loginSource = readFileSync(join(repo, "web/src/pages/auth/LoginPage.vue"), "utf8");
  assert.match(
    loginSource,
    /const disabled =\s*params\.get\("disableAutoLogin"\) === "true" \|\|\s*params\.has\("login_error"\) \|\|\s*Boolean\(authState\.authError\.value\) \|\|\s*secondFactorPending\.value/,
    "no SSO bounce after an auth failure or pending 2FA",
  );
});
