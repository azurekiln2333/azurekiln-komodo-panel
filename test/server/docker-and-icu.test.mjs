/**
 * Contract tests for the deployment surface of the panel:
 *
 *   1. The minimal Alpine 3.23 runtime image (`Dockerfile`): a Node 24.22.3
 *      build stage, an npm-less Alpine 3.23 runtime stage with the UID/GID
 *      1000 `node` user, port 19204 and a `/panel/health` healthcheck.
 *   2. `docker-compose.yaml` + `.env.example`: `env_file`-only runtime wiring with
 *      built-in image defaults, default port 19204 and a configurable
 *      `KOMODO_UPSTREAM` pointing at a local/containerised 9120.
 *   3. No exotic ICU locales (e.g. `en-CA`, `fr-CA`, `en-AU`, `en-GB`) are
 *      passed to `Intl.DateTimeFormat` or the `toLocale*String` family.
 *   4. `server/routes.js` covers every Komodo Core proxy prefix plus the
 *      panel-owned `/panel/health` and `/panel/runtime-config` endpoints.
 *
 * Pure `node:test` + `node:fs`; the frontend scan is a lightweight
 * `fs.readdirSync` walk that skips `node_modules`/`dist`.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  classifyRoute,
  PANEL_ENDPOINTS,
  PANEL_PREFIX,
  PROXIED_PREFIXES,
} from "../../server/routes.js";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

function read(relativePath) {
  return fs.readFileSync(path.join(REPO_ROOT, relativePath), "utf8");
}

/** The `komodo-panel:` service block text (2-space children until the next 2-space key). */
function composeService(compose) {
  const lines = compose.split(/\r?\n/);
  const start = lines.findIndex((line) => /^ {2}komodo-panel:\s*$/.test(line));
  assert.ok(start >= 0, "docker-compose.yaml declares the komodo-panel service");
  const body = [];
  for (const line of lines.slice(start + 1)) {
    if (/^ {2}\S/.test(line)) break;
    body.push(line);
  }
  return body.join("\n");
}

/** The `FROM ... AS build` stage text (everything up to the next FROM). */
function buildStageOf(dockerfile) {
  const match = /^FROM\s+\S+\s+AS\s+build\s*$(?<body>[\s\S]*?)^FROM\s/m.exec(dockerfile);
  assert.ok(match, "Dockerfile has a `FROM ... AS build` stage");
  return { from: /^FROM\s+(\S+)\s+AS\s+build\s*$/m.exec(dockerfile)[1], body: match.groups.body };
}

/** The runtime stage text (everything after the last `FROM`). */
function runtimeStageOf(dockerfile) {
  const froms = [...dockerfile.matchAll(/^FROM\s+(\S+)/gm)];
  assert.ok(froms.length >= 2, "Dockerfile has a build stage and a runtime stage");
  const last = froms[froms.length - 1];
  return { from: last[1], body: dockerfile.slice(last.index) };
}

// ---------------------------------------------------------------------------
// 1. Dockerfile: minimal Alpine 3.23 runtime
// ---------------------------------------------------------------------------

test("Dockerfile builds on node:24.22.3-alpine3.23", () => {
  const dockerfile = read("Dockerfile");
  const build = buildStageOf(dockerfile);
  assert.equal(build.from, "node:24.22.3-alpine3.23");
  assert.match(build.body, /^COPY\s+package\.json\s+package-lock\.json\s+\.\/$/m);
  assert.match(build.body, /^RUN\s+npm\s+ci\b/m);
  assert.match(build.body, /^RUN\s+npm\s+run\s+build\b/m);
});

test("Dockerfile runtime is alpine:3.23 with apk nodejs and no npm/node_modules", () => {
  const dockerfile = read("Dockerfile");
  const runtime = runtimeStageOf(dockerfile);

  assert.equal(runtime.from, "alpine:3.23");
  assert.match(runtime.body, /apk add --no-cache nodejs\b/, "installs the npm-less alpine nodejs package");

  // The runtime image must not ship a package manager or node_modules.
  assert.doesNotMatch(runtime.body, /\bapk add\b[^\n]*\b(npm|yarn|corepack)\b/);
  assert.doesNotMatch(runtime.body, /^RUN\s+.*\bnpm\b/m, "no npm invocation in the runtime stage");
  assert.doesNotMatch(runtime.body, /^RUN\s+.*\byarn\b/m);
  assert.doesNotMatch(runtime.body, /^RUN\s+.*\bcorepack\b/m);
  assert.doesNotMatch(runtime.body, /COPY\s+[^\n]*node_modules/, "no node_modules copied into the runtime layer");
  assert.match(runtime.body, /COPY --from=build \/app\/web\/dist \.\/web\/dist/);
});

test("Dockerfile creates/reuses UID/GID 1000 node user and runs as node", () => {
  const dockerfile = read("Dockerfile");
  const runtime = runtimeStageOf(dockerfile).body;

  // Idempotent: reuse an existing `node` account if a package ever creates one.
  // Uses busybox grep (minimal alpine:3.23 has no getent from musl-utils).
  assert.match(runtime, /grep -q '\^node:' \/etc\/group/);
  assert.match(runtime, /addgroup -g 1000 node/);
  assert.match(runtime, /grep -q '\^node:' \/etc\/passwd/);
  assert.match(runtime, /adduser -u 1000 -G node -s \/bin\/sh -D node/);
  assert.doesNotMatch(runtime, /getent/);
  assert.match(runtime, /^USER node$/m);
});

test("Dockerfile exposes 19204 and healthchecks /panel/health", () => {
  const dockerfile = read("Dockerfile");
  const runtime = runtimeStageOf(dockerfile).body;

  assert.match(runtime, /^ENV\b[\s\S]*?\bPORT=19204\b/m);
  assert.match(runtime, /^EXPOSE 19204$/m);
  assert.match(runtime, /^HEALTHCHECK\b[\s\S]*\/panel\/health/m);
  assert.match(runtime, /^CMD \["node", "server\/index\.js"\]$/m);
});

test("Dockerfile bakes every runtime default into the image", () => {
  const runtime = runtimeStageOf(read("Dockerfile")).body;
  const envBlock = /^ENV\s(?<env>[\s\S]*?)\n(?=\S)/m.exec(runtime);
  assert.ok(envBlock, "runtime stage declares an ENV block");
  const env = envBlock.groups.env;

  // Booting without a `.env` must behave exactly like the composed deployment.
  for (const assignment of [
    "NODE_ENV=production",
    "HOST=0.0.0.0",
    "PORT=19204",
    "KOMODO_UPSTREAM=http://host.docker.internal:9120",
    "KOMODO_PRESERVE_HOST=true",
    "KOMODO_UPSTREAM_INSECURE_TLS=false",
    "REQUEST_TIMEOUT_MS=120000",
    "LOG_LEVEL=info",
    "TZ=Asia/Shanghai",
  ]) {
    assert.match(env, new RegExp(`\\b${assignment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`), assignment);
  }
});

// ---------------------------------------------------------------------------
// 2. docker-compose.yaml and .env.example
// ---------------------------------------------------------------------------

test("docker-compose.yaml relies on env_file and built-in image defaults", () => {
  const compose = read("docker-compose.yaml");
  const service = composeService(compose);

  // No duplicated runtime configuration: `.env` is the single source of overrides.
  assert.doesNotMatch(service, /^ {4}environment:/m, "no environment: block in the service");
  assert.match(service, /^ {4}env_file:\s*$\n {6}- path: \.env\s*\n {8}required: false\s*$/m);
  assert.match(compose, /\.env 缺失时镜像内置默认值仍可正常启动/);
  assert.match(compose, /built-in image defaults boot cleanly without it/);

  assert.match(compose, /PANEL_PORT:-19204/, "host port defaults to 19204");
  assert.match(compose, /PANEL_BIND_HOST:-127\.0\.0\.1/, "binds loopback by default");
  assert.match(compose, /^\s+- "\$\{PANEL_BIND_HOST:-127\.0\.0\.1\}:\$\{PANEL_PORT:-19204\}:19204"$/m);
  assert.match(compose, /KOMODO_UPSTREAM=http:\/\/127\.0\.0\.1:9120/, "documents the loopback/host-network 9120 choice");
  assert.match(compose, /KOMODO_UPSTREAM=http:\/\/komodo-core:9120/, "documents the shared-network 9120 choice");
  assert.match(compose, /host\.docker\.internal:host-gateway/);
  assert.match(compose, /\/panel\/health/, "compose healthcheck uses /panel/health");
});

test(".env.example documents port 19204 and the KOMODO_UPSTREAM choices", () => {
  const envExample = read(".env.example");

  assert.match(envExample, /^PORT=19204$/m);
  assert.match(envExample, /^PANEL_PORT=19204$/m);
  assert.match(envExample, /^KOMODO_UPSTREAM=http:\/\/host\.docker\.internal:9120$/m);
  assert.match(envExample, /KOMODO_UPSTREAM=http:\/\/127\.0\.0\.1:9120/, "documents the loopback/host-network 9120 choice");
  assert.match(envExample, /KOMODO_UPSTREAM=http:\/\/komodo-core:9120/, "documents the shared-network 9120 choice");
});

// ---------------------------------------------------------------------------
// 3. Zero exotic ICU locales
// ---------------------------------------------------------------------------

/** Walk a directory tree for the given source extensions (lightweight, skip heavy dirs). */
function collectSourceFiles(root, extensions, { skipDirs = new Set(["node_modules", "dist", ".git"]) } = {}) {
  const found = [];
  const visit = (dir) => {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (skipDirs.has(entry.name) || entry.name.startsWith(".")) continue;
        visit(full);
      } else if (entry.isFile() && extensions.has(path.extname(entry.name))) {
        found.push(full);
      }
    }
  };
  visit(root);
  return found;
}

const EXOTIC_ICU_LOCALES = ["en-CA", "fr-CA", "en-AU", "en-GB", "en-NZ", "de-CH", "fr-CH", "es-419"];

/**
 * Strip comments and string literals keeping their positions so a found
 * `Intl.DateTimeFormat(...)` call keeps its real argument text. Simple
 * scanner is enough for our own sources.
 */
function findLocaleArguments(source) {
  const findings = [];
  const patterns = [
    /Intl\.DateTimeFormat\s*(?:\.\s*\(?\s*)?\(?\s*(['"])([A-Za-z]{2,3}(?:[-_][A-Za-z0-9]+)*)\1/g,
    /\.toLocale(?:Date|Time)?String\s*\(\s*(['"])([A-Za-z]{2,3}(?:[-_][A-Za-z0-9]+)*)\1/g,
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      findings.push(match[2]);
    }
  }
  return findings;
}

test("no exotic ICU locale is passed to Intl.DateTimeFormat or toLocale*String", () => {
  const serverFiles = collectSourceFiles(path.join(REPO_ROOT, "server"), new Set([".js", ".mjs", ".cjs"]));
  const frontendFiles = collectSourceFiles(
    path.join(REPO_ROOT, "web", "src"),
    new Set([".ts", ".tsx", ".js", ".jsx", ".vue"]),
  );

  assert.ok(serverFiles.length > 0, "found server sources to scan");
  assert.ok(frontendFiles.length > 0, "found frontend sources to scan");

  const offenders = [];
  for (const file of [...serverFiles, ...frontendFiles]) {
    const source = fs.readFileSync(file, "utf8");
    for (const locale of findLocaleArguments(source)) {
      const normalized = locale.replace(/_/g, "-").toLowerCase();
      if (EXOTIC_ICU_LOCALES.some((exotic) => exotic.toLowerCase() === normalized)) {
        offenders.push(`${path.relative(REPO_ROOT, file)}: ${locale}`);
      }
    }
  }

  assert.deepEqual(offenders, [], `exotic ICU locales found:\n${offenders.join("\n")}`);
});

test("frontend date formatting only uses the supported locales or undefined/default", () => {
  const files = collectSourceFiles(
    path.join(REPO_ROOT, "web", "src"),
    new Set([".ts", ".tsx", ".vue"]),
  );
  const offenders = [];
  for (const file of files) {
    const source = fs.readFileSync(file, "utf8");
    for (const locale of findLocaleArguments(source)) {
      const normalized = locale.replace(/_/g, "-");
      if (!["en", "en-US", "zh-CN", "zh-TW"].includes(normalized)) {
        offenders.push(`${path.relative(REPO_ROOT, file)}: ${locale}`);
      }
    }
  }
  assert.deepEqual(offenders, [], `unexpected locale tags:\n${offenders.join("\n")}`);
});

// ---------------------------------------------------------------------------
// 4. Full proxy prefix contract on server/routes.js
// ---------------------------------------------------------------------------

const KOMODO_CORE_PREFIXES = [
  "/auth",
  "/read",
  "/write",
  "/execute",
  "/user",
  "/terminal",
  "/ws",
  "/listener",
  "/supporter",
  "/version",
  "/docs",
  "/openapi.json",
  "/client",
];

test("server/routes.js exports all 13 Komodo Core proxy prefixes", () => {
  assert.deepEqual([...PROXIED_PREFIXES].sort(), [...KOMODO_CORE_PREFIXES].sort());
});

test("every Komodo Core prefix classifies as proxy, including exact matches", () => {
  for (const prefix of KOMODO_CORE_PREFIXES) {
    assert.equal(classifyRoute(prefix), "proxy", `${prefix} exact match`);
    assert.equal(classifyRoute(`${prefix}/nested/call`), "proxy", `${prefix}/nested/call`);
    assert.equal(classifyRoute(`/api${prefix}/call`), "static", `/api${prefix}/call is not a proxy path`);
  }
});

test("panel-owned /panel/health and /panel/runtime-config stay in the panel namespace", () => {
  assert.equal(PANEL_PREFIX, "/panel");
  assert.deepEqual(PANEL_ENDPOINTS, {
    health: "/panel/health",
    runtimeConfig: "/panel/runtime-config",
  });

  for (const endpoint of Object.values(PANEL_ENDPOINTS)) {
    assert.equal(classifyRoute(endpoint), "panel", endpoint);
  }

  // `/panel` itself and nested panel routes are panel-owned, not proxied.
  assert.equal(classifyRoute("/panel"), "panel");
  assert.equal(classifyRoute("/panel/health?probe=1"), "panel");

  // A near-miss prefix must not be captured.
  assert.equal(classifyRoute("/panelist"), "static");
});
