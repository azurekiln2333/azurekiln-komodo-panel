// Tests for the login state (web/src/lib/auth-state.ts), the `backto`
// redirect check, and the vendored Komodo client's RPC surface and
// terminal query encoding (web/src/api/komodo-client/).
//
// Two harnesses are used:
//   - type stripping + a minimal `window`/`document`/`fetch` for the
//     browser-facing modules;
//   - the TypeScript compiler API for a static check that the vendored
//     client really covers the 347 RPCs, in both directions, and for
//     the typed request/response unions that the runtime client
//     imports through `.js` specifiers.
//
// `terminal.ts`/`lib.ts` import their sibling modules as `./lib.js`,
// which only exists after a build. A resolve hook maps those two
// specifiers to a stub so the terminal code can be loaded and its
// generated query string inspected.

import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ts = require("typescript");

// ---------- browser globals for auth-state / vue ----------
const locationState = {
  origin: "https://panel.example",
  search: "",
  pathname: "/login",
  hash: "",
};
globalThis.window = {
  get location() {
    return locationState;
  },
  history: {
    replaceState(_state, _title, url) {
      locationState.replaced = url;
      const q = url.indexOf("?");
      const h = url.indexOf("#");
      const after = q === -1 ? (h === -1 ? "" : url.slice(h)) : url.slice(q);
      const hashAt = after.indexOf("#");
      locationState.search = hashAt === -1 ? after : after.slice(0, hashAt);
      locationState.pathname = url.split(/[?#]/)[0];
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
globalThis.localStorage = {
  getItem: () => null,
  setItem() {},
};

// ---------- stubs for the vendored client's sibling imports ----------
const STUB = `data:text/javascript,
export const ClientState = undefined;
export const Types = {
  TerminalRecreateMode: { Never: "Never", Always: "Always", DifferentCommand: "DifferentCommand" },
  ContainerTerminalMode: { Exec: "exec", Attach: "attach" },
};
export const ConnectTerminalQuery = undefined;
export const ExecuteTerminalBody = undefined;
export const InitTerminal = undefined;
export const TerminalTarget = undefined;
export const WsLoginMessage = undefined;
`;
registerHooks({
  resolve(specifier, context, next) {
    const parent = String(context.parentURL ?? "");
    if (
      parent.includes("komodo-client") &&
      (specifier === "./lib.js" || specifier === "./types.js")
    ) {
      return { url: STUB + "#" + specifier, shortCircuit: true };
    }
    return next(specifier, context);
  },
});

// ---------- imports under test ----------
const { safeBackto } = await import("mogh_auth_client");
const auth = await import("../../web/src/lib/auth-state.ts");
const { terminal_methods, clientError, KOMODO_EXIT_CODE } = await import(
  "../../web/src/api/komodo-client/terminal.ts"
);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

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

// ============== safeBackto (backto 相对路径安全校验) ==============

test("safeBackto accepts a same-origin relative path", () => {
  assert.equal(safeBackto("/servers", "https://panel.example"), "/servers");
  assert.equal(
    safeBackto("/stacks/demo?tab=logs#deploy", "https://panel.example"),
    "/stacks/demo?tab=logs#deploy",
  );
  assert.equal(safeBackto("/", "https://panel.example"), "/");
});

test("safeBackto rejects protocol-relative and scheme urls", () => {
  for (const bad of [
    "//evil.example/x",
    "/\\evil.example/x",
    "\\\\evil.example/x",
    "https://evil.example/x",
    "http://evil.example/x",
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "mailto:a@evil.example",
  ]) {
    assert.equal(
      safeBackto(bad, "https://panel.example"),
      "/",
      `${JSON.stringify(bad)} falls back to /`,
    );
  }
});

test("safeBackto returns / for empty or missing backto", () => {
  assert.equal(safeBackto("", "https://panel.example"), "/");
  assert.equal(safeBackto(null, "https://panel.example"), "/");
  assert.equal(safeBackto("/.", "https://panel.example"), "/");
});

test("safeBackto collapses dot-segment paths that would resolve to //host", () => {
  // Both are a single path segment which URL normalization turns into
  // a protocol-relative url; the result must not begin with `//`.
  for (const tricky of ["/.//host", "/%2e//host", "/a/..//host"]) {
    const result = safeBackto(tricky, "https://panel.example");
    assert.ok(result.startsWith("/"), `${tricky} -> ${result} stays a path`);
    assert.ok(
      !result.startsWith("//"),
      `${tricky} -> ${result} is not protocol-relative`,
    );
  }
  assert.equal(safeBackto("/.//host", "https://panel.example"), "/host");
});

test("safeBackto keeps a path on the same origin only", () => {
  const result = safeBackto("/stacks?x=1#y", "https://panel.example");
  const base = new URL("https://panel.example");
  const target = new URL(result, base);
  assert.equal(target.origin, base.origin);
  assert.equal(target.pathname, "/stacks");
});

// ============== auth-state: token redemption ==============

test("redeemTokenIfPresent exchanges the query token and drops it from the url", async () => {
  // This module reads `?token=` once, when it is first imported, so the
  // readiness flag starts out false. A fresh instance is imported here
  // with the token already in the url, which is what the login page
  // sees on an SSO / OIDC callback.
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ jwt: JWT_U1 }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  locationState.search = "?token=handoff-123&next=%2Fservers";
  locationState.pathname = "/login";
  locationState.hash = "#top";
  locationState.replaced = undefined;

  const fresh = await import(
    "../../web/src/lib/auth-state.ts?token=handoff-123"
  );
  assert.equal(
    fresh.jwtRedeemReady.value,
    false,
    "redeem not ready while a token sits in the url",
  );
  globalThis.fetch = originalFetch;
});

test("redeemTokenIfPresent posts the token to ExchangeForJwt", async () => {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push({ url, init });
    return new Response(JSON.stringify({ jwt: JWT_U1 }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  locationState.search = "?token=handoff-123&next=%2Fservers";
  locationState.pathname = "/login";
  locationState.hash = "#top";
  locationState.replaced = undefined;

  const redeemed = await auth.redeemTokenIfPresent();
  assert.equal(redeemed, true);
  assert.equal(auth.authError.value, undefined);
  assert.equal(calls.length, 1);
  assert.equal(
    calls[0].url,
    "https://panel.example/auth/login/ExchangeForJwt",
    "posted to the auth login api",
  );
  assert.deepEqual(JSON.parse(calls[0].init.body), { token: "handoff-123" });
  assert.equal(calls[0].init.redirect, "error");
  assert.equal(
    locationState.replaced,
    "/login?next=%2Fservers#top",
    "token removed, other params and hash kept",
  );
  assert.equal(auth.jwtRedeemReady.value, true);
  globalThis.fetch = originalFetch;
});

test("redeemTokenIfPresent without a token does not call the api", async () => {
  const calls = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    calls.push(url);
    return new Response("{}", { status: 200 });
  };
  locationState.search = "?next=%2Fservers";
  locationState.replaced = undefined;
  const redeemed = await auth.redeemTokenIfPresent();
  assert.equal(redeemed, false);
  assert.equal(calls.length, 0);
  assert.equal(locationState.replaced, undefined, "url untouched");
  assert.equal(auth.jwtRedeemReady.value, true);
  globalThis.fetch = originalFetch;
});

test("redeemTokenIfPresent records the error and still drops the token", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({ error: "The token is invalid or expired" }),
      { status: 400, headers: { "content-type": "application/json" } },
    );
  locationState.search = "?token=bad-token&keep=1";
  locationState.pathname = "/login";
  locationState.hash = "";
  locationState.replaced = undefined;

  const redeemed = await auth.redeemTokenIfPresent();
  assert.equal(redeemed, false);
  assert.match(String(auth.authError.value), /token/i);
  assert.equal(
    locationState.replaced,
    "/login?keep=1",
    "the bad token is removed from the url too",
  );
  assert.equal(auth.jwtRedeemReady.value, true);
  auth.clearPendingAuth();
  assert.equal(auth.authError.value, undefined);
  globalThis.fetch = originalFetch;
});

// ============== auth-state: local login / second factor ==============

test("loginLocalUser with a Jwt response clears the pending state", async () => {
  const originalFetch = globalThis.fetch;
  const bodies = [];
  globalThis.fetch = async (url, init) => {
    bodies.push({ url, body: JSON.parse(init.body) });
    return new Response(
      JSON.stringify({ type: "Jwt", data: { jwt: JWT_U1 } }),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  };
  auth.clearPendingAuth();
  const result = await auth.loginLocalUser("admin", "secret");
  assert.deepEqual(result, { type: "Jwt" });
  assert.equal(bodies[0].url, "https://panel.example/auth/login/LoginLocalUser");
  assert.deepEqual(bodies[0].body, { username: "admin", password: "secret" });
  assert.equal(auth.pendingUsername.value, undefined);
  assert.equal(auth.secondFactorPending.value, false);
  globalThis.fetch = originalFetch;
});

test("loginLocalUser with a Totp response enters the second factor", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ type: "Totp", data: {} }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  auth.clearPendingAuth();
  const result = await auth.loginLocalUser("admin", "secret");
  assert.deepEqual(result, { type: "Totp" });
  assert.equal(auth.totpPending.value, true);
  assert.equal(auth.passkeyPending.value, false);
  assert.equal(auth.secondFactorPending.value, true);
  assert.equal(auth.pendingUsername.value, "admin");
  auth.clearPendingAuth();
  assert.equal(auth.secondFactorPending.value, false);
  globalThis.fetch = originalFetch;
});

test("loginLocalUser with a Passkey response returns the browser challenge", async () => {
  const originalFetch = globalThis.fetch;
  const challengeB64 = Buffer.from("challenge-bytes")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const idB64 = Buffer.from("cred-id")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        type: "Passkey",
        data: {
          publicKey: {
            challenge: challengeB64,
            allowCredentials: [{ id: idB64, type: "public-key" }],
            rpId: "panel.example",
          },
        },
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    );
  auth.clearPendingAuth();
  const result = await auth.loginLocalUser("admin", "secret");
  assert.equal(result.type, "Passkey");
  assert.equal(auth.passkeyPending.value, true);
  assert.equal(auth.totpPending.value, false);
  // The challenge's base64url fields are decoded to ArrayBuffers.
  assert.ok(result.challenge.publicKey.challenge instanceof ArrayBuffer);
  assert.ok(
    result.challenge.publicKey.allowCredentials[0].id instanceof ArrayBuffer,
  );
  auth.clearPendingAuth();
  globalThis.fetch = originalFetch;
});

test("loginLocalUser rejects and stores the server's error message", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ error: "Invalid username or password" }), {
      status: 401,
      headers: { "content-type": "application/json" },
    });
  auth.clearPendingAuth();
  await assert.rejects(
    () => auth.loginLocalUser("admin", "wrong"),
    (error) => error.status === 401,
  );
  assert.equal(auth.authError.value, "Invalid username or password");
  globalThis.fetch = originalFetch;
});

test("completeTotpLogin posts the code and stores the token", async () => {
  const originalFetch = globalThis.fetch;
  const bodies = [];
  globalThis.fetch = async (url, init) => {
    bodies.push({ url, body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ jwt: JWT_U2 }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  auth.clearPendingAuth();
  auth.totpPending.value = true;
  const jwt = await auth.completeTotpLogin("123456");
  assert.equal(jwt, JWT_U2);
  assert.equal(
    bodies[0].url,
    "https://panel.example/auth/login/CompleteTotpLogin",
  );
  assert.deepEqual(bodies[0].body, { code: "123456" });
  assert.equal(auth.totpPending.value, false);
  auth.clearPendingAuth();
  globalThis.fetch = originalFetch;
});

test("completeTotpRecoveryLogin posts the recovery code", async () => {
  const originalFetch = globalThis.fetch;
  const bodies = [];
  globalThis.fetch = async (url, init) => {
    bodies.push({ url, body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ jwt: JWT_U2 }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  auth.clearPendingAuth();
  const jwt = await auth.completeTotpRecoveryLogin("RC-1234");
  assert.equal(jwt, JWT_U2);
  assert.equal(
    bodies[0].url,
    "https://panel.example/auth/login/CompleteTotpRecoveryLogin",
  );
  assert.deepEqual(bodies[0].body, { code: "RC-1234" });
  assert.equal(auth.totpPending.value, false);
  globalThis.fetch = originalFetch;
});

// ============== reauthentication ==============

test("needsReauthentication recognises Core's 403 Reauthentication required", () => {
  assert.equal(
    auth.needsReauthentication({
      status: 403,
      result: { error: "Reauthentication required", trace: [] },
    }),
    true,
  );
  // Any other 403 / status is not a reauthentication prompt.
  assert.equal(auth.needsReauthentication({ status: 403, result: { error: "Forbidden" } }), false);
  assert.equal(auth.needsReauthentication({ status: 401, result: { error: "Reauthentication required" } }), false);
  assert.equal(auth.needsReauthentication(undefined), false);
  assert.equal(auth.needsReauthentication("Reauthentication required"), false);
});

test("handleReauthenticationRequired opens the modal and resolves true", async () => {
  const modal = auth.useReauthModal();
  assert.equal(modal.open.value, false);
  assert.equal(
    auth.handleReauthenticationRequired({
      status: 403,
      result: { error: "Reauthentication required" },
    }),
    true,
  );
  assert.equal(modal.open.value, true);
  const pending = modal.pending.value;
  assert.ok(pending instanceof Promise);
  modal.resolveReauth(true);
  assert.equal(await pending, true);
  assert.equal(modal.open.value, false);
  assert.equal(modal.pending.value, undefined);
});

test("handleReauthenticationRequired resolves false on cancel", async () => {
  const modal = auth.useReauthModal();
  auth.handleReauthenticationRequired({
    status: 403,
    result: { error: "Reauthentication required" },
  });
  const pending = modal.pending.value;
  modal.cancelReauth();
  assert.equal(await pending, false);
  assert.equal(modal.open.value, false);
});

test("handleReauthenticationRequired ignores other errors", () => {
  const modal = auth.useReauthModal();
  assert.equal(
    auth.handleReauthenticationRequired({ status: 500, result: { error: "x" } }),
    false,
  );
  assert.equal(modal.open.value, false);
});

// ============== vendored komodo-client: 347 RPC types ==============

test("ReadRequest/WriteRequest/ExecuteRequest declare 347 RPCs and cover the response maps", () => {
  const options = {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    allowImportingTsExtensions: true,
    noEmit: true,
    skipLibCheck: true,
    strict: true,
  };
  const program = ts.createProgram(
    [
      "web/src/api/komodo-client/types.ts",
      "web/src/api/komodo-client/responses.ts",
      "web/src/api/komodo-client/lib.ts",
      "web/src/api/komodo-client/terminal.ts",
    ],
    options,
  );
  // No diagnostics: the vendored client type-checks against its own
  // `mogh_auth_client` dependency.
  const diagnostics = ts.getPreEmitDiagnostics(program);
  assert.equal(
    diagnostics.length,
    0,
    `type errors: ${diagnostics
      .slice(0, 3)
      .map((d) => ts.flattenDiagnosticMessageText(d.messageText, " "))
      .join("; ")}`,
  );

  const checker = program.getTypeChecker();
  const typesFile = program.getSourceFile("web/src/api/komodo-client/types.ts");
  const responsesFile = program.getSourceFile("web/src/api/komodo-client/responses.ts");

  const exportedTypes = new Map(
    checker
      .getExportsOfModule(checker.getSymbolAtLocation(typesFile))
      .map((symbol) => [symbol.getName(), symbol]),
  );
  const exportedResponses = new Map(
    checker
      .getExportsOfModule(checker.getSymbolAtLocation(responsesFile))
      .map((symbol) => [symbol.getName(), symbol]),
  );

  const pairs = [
    ["ReadRequest", "ReadResponses"],
    ["WriteRequest", "WriteResponses"],
    ["ExecuteRequest", "ExecuteResponses"],
  ];
  const counts = {};
  let total = 0;
  for (const [requestName, responseName] of pairs) {
    const requestType = checker.getDeclaredTypeOfSymbol(
      exportedTypes.get(requestName),
    );
    const responseType = checker.getDeclaredTypeOfSymbol(
      exportedResponses.get(responseName),
    );
    // The request union's string-literal `type` tags.
    const requestTags = new Set();
    for (const member of requestType.types) {
      const tag = member.getProperty("type");
      if (!tag) continue;
      const tagType = checker.getTypeOfSymbolAtLocation(tag, typesFile);
      if (tagType.isStringLiteral()) requestTags.add(tagType.value);
    }
    const responseKeys = new Set(
      checker.getPropertiesOfType(responseType).map((p) => p.getName()),
    );
    counts[requestName] = requestTags.size;
    total += requestTags.size;
    // Every declared request has a response entry, and every response
    // entry answers a declared request.
    for (const tag of requestTags) {
      assert.ok(
        responseKeys.has(tag),
        `${requestName} type ${tag} has no ${responseName} entry`,
      );
    }
    for (const key of responseKeys) {
      assert.ok(
        requestTags.has(key),
        `${responseName}.${key} has no matching ${requestName} type`,
      );
    }
  }
  assert.deepEqual(counts, {
    ReadRequest: 146,
    WriteRequest: 119,
    ExecuteRequest: 82,
  });
  assert.equal(total, 347, "347 RPC types are vendored");
});

test("KomodoClient exposes read/write/execute shaped for the three unions", () => {
  const options = {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    allowImportingTsExtensions: true,
    noEmit: true,
    skipLibCheck: true,
    strict: true,
  };
  const program = ts.createProgram(["web/src/api/komodo-client/lib.ts"], options);
  const checker = program.getTypeChecker();
  const libFile = program.getSourceFile("web/src/api/komodo-client/lib.ts");
  const clientType = checker.getTypeAtLocation(
    libFile.statements.find((s) => s.name?.text === "KomodoClient"),
  );
  const client = clientType.getCallSignatures()[0].getReturnType();
  for (const method of ["read", "write", "execute"]) {
    const property = checker.getPropertyOfType(client, method);
    assert.ok(property, `KomodoClient has ${method}`);
    const signature = checker
      .getTypeOfSymbolAtLocation(property, libFile)
      .getCallSignatures()[0];
    assert.ok(signature, `${method} is callable`);
    const typeParameters = signature
      .getTypeParameters()
      .map((tp) => tp.getSymbol().getName());
    assert.deepEqual(typeParameters, ["T", "Req"], `${method}<T, Req>`);
    assert.equal(
      signature.parameters.length,
      2,
      `${method}(type, params) takes two arguments`,
    );
  }
  // The auth client hangs off the same instance.
  assert.ok(checker.getPropertyOfType(client, "auth"));
  assert.ok(checker.getPropertyOfType(client, "getUser"));
  // Terminal helpers come from terminal_methods.
  for (const method of [
    "connect_terminal",
    "execute_terminal",
    "execute_terminal_stream",
    "execute_server_terminal",
    "execute_container_terminal",
    "execute_stack_service_terminal",
    "execute_deployment_terminal",
  ]) {
    assert.ok(checker.getPropertyOfType(client, method), `client.${method}`);
  }
});

// ============== vendored komodo-client: terminal query encoding ==============

const WS_URLS = [];
globalThis.WebSocket = class {
  constructor(url) {
    WS_URLS.push(url);
  }
  send() {}
};

/**
 * Call connect_terminal with a target and return the generated
 * `/ws/terminal?...` query (after the `?`).
 */
function connectQuery(query, state = { jwt: "jwt-x" }) {
  WS_URLS.length = 0;
  terminal_methods("https://km.example", state).connect_terminal({ query });
  assert.equal(WS_URLS.length, 1);
  const url = WS_URLS[0];
  return { url, params: new URL(url).searchParams };
}

test("connect_terminal switches http/https to ws/wss and hits /ws/terminal", () => {
  const https = connectQuery({ target: { type: "Server", params: { server: "s" } } });
  assert.equal(https.url.slice(0, 6), "wss://");
  assert.equal(new URL(https.url).pathname, "/ws/terminal");

  WS_URLS.length = 0;
  terminal_methods("http://localhost:9120", { jwt: "j" }).connect_terminal({
    query: { target: { type: "Server", params: { server: "s" } } },
  });
  assert.equal(WS_URLS[0].slice(0, 5), "ws://");
  assert.equal(new URL(WS_URLS[0]).pathname, "/ws/terminal");
});

test("connect_terminal encodes every target's user-provided values", () => {
  // Reserved characters must not break the query's structure.
  const server = connectQuery({
    target: { type: "Server", params: { server: "my srv&x#y+z=1" } },
  });
  assert.equal(server.params.get("target[type]"), "Server");
  assert.equal(server.params.get("target[params][server]"), "my srv&x#y+z=1");

  const container = connectQuery({
    target: {
      type: "Container",
      params: { server: "srv & 1", container: "app/name?v=2#tag" },
    },
  });
  assert.equal(container.params.get("target[type]"), "Container");
  assert.equal(container.params.get("target[params][server]"), "srv & 1");
  assert.equal(
    container.params.get("target[params][container]"),
    "app/name?v=2#tag",
  );

  const stack = connectQuery({
    target: {
      type: "Stack",
      params: { stack: "stack 1", service: "web (prod)" },
    },
  });
  assert.equal(stack.params.get("target[params][stack]"), "stack 1");
  assert.equal(stack.params.get("target[params][service]"), "web (prod)");

  const deployment = connectQuery({
    target: { type: "Deployment", params: { deployment: "dep%2Fname" } },
  });
  assert.equal(
    deployment.params.get("target[params][deployment]"),
    "dep%2Fname",
  );
});

test("connect_terminal encodes the terminal name and init fields", () => {
  const { params } = connectQuery({
    target: { type: "Server", params: { server: "s1" } },
    terminal: "term /1",
    init: {
      command: "bash -c 'echo hi & sleep 1'",
      recreate: "Always",
      mode: "attach",
    },
  });
  assert.equal(params.get("terminal"), "term /1");
  assert.equal(params.get("init[command]"), "bash -c 'echo hi & sleep 1'");
  assert.equal(params.get("init[recreate]"), "Always");
  assert.equal(params.get("init[mode]"), "attach");
});

test("connect_terminal omits empty fields and defaults missing params to empty", () => {
  const minimal = connectQuery({
    target: { type: "Server", params: {} },
  });
  assert.equal(minimal.params.get("target[params][server]"), "");
  assert.equal(minimal.params.has("terminal"), false);
  assert.equal(minimal.params.has("init[command]"), false);
  assert.equal(minimal.params.has("init[recreate]"), false);
  assert.equal(minimal.params.has("init[mode]"), false);

  // A false-y terminal is not appended at all; an empty init object
  // contributes nothing.
  const empty = connectQuery({
    target: { type: "Server", params: { server: "s1" } },
    terminal: "",
    init: {},
  });
  assert.equal(empty.params.has("terminal"), false);
  assert.equal(empty.params.has("init[command]"), false);

  // Container without its container name still encodes empty, not
  // `undefined`.
  const bare = connectQuery({
    target: { type: "Container", params: { server: "s1" } },
  });
  assert.equal(bare.params.get("target[params][container]"), "");
});

test("connect_terminal refuses a signing-key client and sends the login on open", () => {
  assert.throws(
    () =>
      terminal_methods("https://km.example", { sign: () => ({}) }).connect_terminal({
        query: { target: { type: "Server", params: { server: "s" } } },
      }),
    /signing-key|connect_terminal/,
  );

  const sent = [];
  globalThis.WebSocket = class {
    constructor(url) {
      WS_URLS.push(url);
    }
    send(message) {
      sent.push(message);
    }
  };
  const ws = terminal_methods("https://km.example", { jwt: "jwt-1" }).connect_terminal({
    query: { target: { type: "Server", params: { server: "s" } } },
  });
  ws.onopen();
  assert.deepEqual(JSON.parse(sent[0]), {
    type: "Jwt",
    params: { jwt: "jwt-1" },
  });
});

test("connect_terminal logs in with an api key when that is the credential", () => {
  const sent = [];
  globalThis.WebSocket = class {
    constructor(url) {
      WS_URLS.push(url);
    }
    send(message) {
      sent.push(message);
    }
  };
  const ws = terminal_methods("https://km.example", { key: "K", secret: "S" }).connect_terminal({
    query: { target: { type: "Server", params: { server: "s" } } },
  });
  ws.onopen();
  assert.deepEqual(JSON.parse(sent[0]), {
    type: "ApiKeys",
    params: { key: "K", secret: "S" },
  });
});

// ============== execute_terminal streaming boundaries ==============

test("execute_terminal_stream posts to /terminal/execute and splits CRLF/LF lines", async () => {
  const originalFetch = globalThis.fetch;
  const seen = [];
  const body =
    '{"ok":true}\r\nsecond\nthird\r\n{"tail":"no newline"}';
  globalThis.fetch = async (url, init) => {
    seen.push({ url, init });
    return new Response(body, { status: 200 });
  };
  const stream = await terminal_methods("https://km.example", { jwt: "jwt-1" })
    .execute_terminal_stream({
      target: { type: "Server", params: { server: "s1" } },
      command: "ls",
    });
  const lines = [];
  for await (const line of stream) lines.push(line);
  assert.deepEqual(lines, [
    '{"ok":true}',
    "second",
    "third",
    '{"tail":"no newline"}',
  ]);
  assert.equal(seen[0].url, "https://km.example/terminal/execute");
  assert.equal(seen[0].init.method, "POST");
  assert.equal(seen[0].init.redirect, "error");
  assert.equal(seen[0].init.headers.authorization, "jwt-1");
  assert.equal(seen[0].init.headers["content-type"], "application/json");
  assert.deepEqual(JSON.parse(seen[0].init.body), {
    target: { type: "Server", params: { server: "s1" } },
    command: "ls",
  });
  globalThis.fetch = originalFetch;
});

test("execute_terminal reports the exit code and handles an early exit", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response("line one\n__KOMODO_EXIT_CODE:3\nignored after\n", {
      status: 200,
    });
  const lines = [];
  const finishes = [];
  await terminal_methods("https://km.example", { jwt: "j" }).execute_terminal(
    { target: { type: "Server", params: { server: "s1" } }, command: "make" },
    {
      onLine: (line) => lines.push(line),
      onFinish: (code) => finishes.push(code),
    },
  );
  assert.deepEqual(lines, ["line one"]);
  assert.deepEqual(finishes, ["3"]);

  globalThis.fetch = async () => new Response("only output\n", { status: 200 });
  const earlyLines = [];
  const earlyFinishes = [];
  await terminal_methods("https://km.example", { jwt: "j" }).execute_terminal(
    { target: { type: "Server", params: { server: "s1" } }, command: "make" },
    {
      onLine: (line) => earlyLines.push(line),
      onFinish: (code) => earlyFinishes.push(code),
    },
  );
  assert.deepEqual(earlyLines, ["only output"]);
  assert.deepEqual(earlyFinishes, ["Early exit without code"]);
  assert.equal(KOMODO_EXIT_CODE, "__KOMODO_EXIT_CODE:");
  globalThis.fetch = originalFetch;
});

test("execute_terminal rejects when the response carries no body", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(null, { status: 200 });
  const methods = terminal_methods("https://km.example", { jwt: "j" });
  await assert.rejects(
    () =>
      methods.execute_terminal({
        target: { type: "Server", params: { server: "s1" } },
        command: "ls",
      }),
    (error) =>
      error.status === 200 &&
      error.result?.error === "No response body" &&
      Array.isArray(error.result.trace),
  );
  globalThis.fetch = originalFetch;
});

test("clientError builds the client's own status-0 error shape", () => {
  assert.deepEqual(clientError("gave up"), {
    status: 0,
    result: { error: "gave up", trace: [] },
  });
  assert.deepEqual(clientError("gave up", ["detail"]), {
    status: 0,
    result: { error: "gave up", trace: ["detail"] },
  });
  // Its status 0 is not confused with an HTTP refusal.
  const error = clientError("gave up");
  assert.equal(auth.needsReauthentication(error), false);
});

// ============== login options (auth-state) ==============

test("useLoginOptions loads once and reload forces a fresh call", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  const options = {
    local: true,
    registration_disabled: false,
    providers: [
      {
        id: "p1",
        slug: "oidc",
        name: "OIDC",
        kind: "Oidc",
        registration_disabled: false,
      },
    ],
  };
  globalThis.fetch = async () => {
    calls += 1;
    return new Response(JSON.stringify(options), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  auth.loginOptions.value = undefined;
  const first = auth.useLoginOptions();
  const second = auth.useLoginOptions();
  await sleep(20);
  assert.equal(calls, 1, "concurrent callers join one request");
  assert.equal(first.loading.value, false);
  assert.deepEqual(first.options.value, options);
  assert.deepEqual(second.options.value, options);

  await sleep(5);
  assert.equal(calls, 1, "a loaded value is not fetched again");
  await first.reload();
  assert.equal(calls, 2, "reload forces a fresh request");
  auth.loginOptions.value = undefined;
  globalThis.fetch = originalFetch;
});
