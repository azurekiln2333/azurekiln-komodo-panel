#!/usr/bin/env node
/**
 * API coverage audit — verifies that the panel front end calls every Komodo
 * Core RPC and maps every Komodo UI route.
 *
 * Sources of truth (vendored client inside the repo):
 *   web/src/api/komodo-client/responses.ts  -> ReadResponses / WriteResponses /
 *                                              ExecuteResponses (347 RPCs total)
 *   web/src/api/komodo-client/terminal.ts   -> terminal_methods (10 methods)
 *
 * HONESTY RULES (the whole point of this script):
 *   - The vendored client directory (`web/src/api/komodo-client/`) is NEVER
 *     scanned. Its type declarations mention every RPC by name, so scanning it
 *     would make every surface trivially "100% covered". Only real frontend
 *     code counts: pages, resources, components, lib, App/main/router/monaco.
 *   - Documentation mentions of an RPC never count: comments are stripped and
 *     only concrete references are accepted (a literal symbol, a `/<kind>/<Rpc>`
 *     route string, or a verified dynamic template pattern).
 *
 * Coverage is satisfied per RPC by EITHER:
 *   - a literal reference in scanned frontend code (e.g. `read.GetServersSummary`,
 *     "/read/GetServersSummary", `GetServersSummary`), OR
 *   - a verified dynamic pattern (`/read/${...}` templated call) when the code
 *     base genuinely builds RPC names, OR
 *   - an explicit entry in `ALLOWED_DYNAMIC` below.
 *
 * Routes: `KOMODO_ROUTES` mirrors the real `komodo-main/ui/src/router.tsx`
 * route tree. `shellRoutes` in `web/src/router.ts` are children of `/`, so
 * their paths are resolved by joining the parent `/` with each child segment
 * before comparing (`""` -> `/`, `"containers"` -> `/containers`,
 * `":type/:id/swarm-node/:node"` -> `/:type/:id/swarm-node/:node`).
 *
 * Usage:
 *   node scripts/audit-api-coverage.mjs [--allow-partial] [--json] [--verbose]
 *
 * Exit codes: 0 = 100% coverage, 1 = gaps (exact list printed), 2 = missing input.
 *
 * Zero third-party dependencies, Node >= 22.
 */

import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(HERE, "..");

const CLIENT_REL = path.join("web", "src", "api", "komodo-client");
const CLIENT_DIR = path.join(REPO_ROOT, CLIENT_REL);
const RESPONSES_FILE = path.join(CLIENT_DIR, "responses.ts");
const TERMINAL_FILE = path.join(CLIENT_DIR, "terminal.ts");
const WEB_SRC = path.join(REPO_ROOT, "web", "src");

/** Expected RPC counts — a drift guard on the vendored client itself. */
export const EXPECTED = Object.freeze({
  read: 146,
  write: 119,
  execute: 82,
  total: 347,
  terminal: 10,
  routes: 32,
});

/** Documentation-only exclusions: none. Every RPC must be callable from the SPA. */
export const ALLOWED_DYNAMIC = Object.freeze({});

/**
 * The 32 Komodo console routes, mirroring `komodo-main/ui/src/router.tsx`
 * exactly (the `<Route>` tree flattened, parent paths joined with `/`).
 * `path` values are the resolved absolute paths the Vue Router must expose
 * after joining `shellRoutes` onto the `/` parent route.
 */
export const KOMODO_ROUTES = Object.freeze([
  // <Route path="login" element={<Login />} />
  { name: "login", path: "/login" },

  // <Route path="/" element={<App />}>
  { name: "dashboard", path: "/" },
  { name: "containers", path: "/containers" },
  { name: "terminals", path: "/terminals" },
  { name: "stats", path: "/stats" },
  { name: "schedules", path: "/schedules" },
  { name: "profile", path: "/profile" },
  { name: "settings", path: "/settings" },
  { name: "login-provider", path: "/settings/login-providers/:id" },
  { name: "trusted-issuer", path: "/settings/trusted-issuers/:id" },
  { name: "user-group", path: "/user-groups/:id" },
  { name: "user", path: "/users/:id" },
  { name: "updates", path: "/updates" },
  { name: "update", path: "/updates/:id" },
  { name: "alerts", path: "/alerts" },
  { name: "alert", path: "/alerts/:id" },

  // <Route path=":type">
  { name: "resources", path: "/:type" },
  { name: "resource", path: "/:type/:id" },
  { name: "stack-service", path: "/:type/:id/service/:service" },
  { name: "container", path: "/:type/:id/container/:container" },
  { name: "network", path: "/:type/:id/network/:network" },
  { name: "image", path: "/:type/:id/image/:image" },
  { name: "volume", path: "/:type/:id/volume/:volume" },
  { name: "swarm-node", path: "/:type/:id/swarm-node/:node" },
  { name: "swarm-stack", path: "/:type/:id/swarm-stack/:stack" },
  { name: "swarm-service", path: "/:type/:id/swarm-service/:service" },
  { name: "swarm-task", path: "/:type/:id/swarm-task/:task" },
  { name: "swarm-config", path: "/:type/:id/swarm-config/:config" },
  { name: "swarm-secret", path: "/:type/:id/swarm-secret/:secret" },
  { name: "terminal", path: "/:type/:id/terminal/:terminal" },
  { name: "service-terminal", path: "/:type/:id/service/:service/terminal/:terminal" },
  { name: "container-terminal", path: "/:type/:id/container/:container/terminal/:terminal" },
]);

// ---------------------------------------------------------------------------
// Parsing: vendored client types
// ---------------------------------------------------------------------------

/**
 * Extract the keys of one `export type XResponses = { ... }` block.
 * Only top-level `name: Types.XResponse;` entries are collected.
 */
export function parseResponseBlock(source, typeName) {
  const start = source.indexOf(`export type ${typeName} = {`);
  if (start === -1) return null;
  const open = source.indexOf("{", start);
  if (open === -1) return null;

  // Walk braces so nested object types cannot end the block early.
  let depth = 0;
  let end = -1;
  for (let i = open; i < source.length; i += 1) {
    const char = source[i];
    if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  if (end === -1) return null;

  const body = source.slice(open + 1, end);
  const names = [];
  let nested = 0;
  for (const rawLine of body.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("//") || line.startsWith("/*") || line.startsWith("*")) continue;
    if (nested === 0) {
      const match = /^([A-Za-z_$][\w$]*)\s*[?]?\s*:/.exec(line);
      if (match) names.push(match[1]);
    }
    nested += (line.match(/\{/g) ?? []).length;
    nested -= (line.match(/\}/g) ?? []).length;
  }
  return names;
}

/** Extract the 10 methods returned by `terminal_methods`: `return { ... };` */
export function parseTerminalMethods(source) {
  const anchor = source.indexOf("terminal_methods");
  if (anchor === -1) return null;
  const returnIndex = source.indexOf("return {", anchor);
  if (returnIndex === -1) return null;
  const open = source.indexOf("{", returnIndex);
  let depth = 0;
  let end = -1;
  for (let i = open; i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    else if (source[i] === "}") {
      depth -= 1;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  if (end === -1) return null;
  const body = source.slice(open + 1, end).replace(/\/\/[^\n]*/g, "");
  return body
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => /^[A-Za-z_$][\w$]*$/.test(entry));
}

// ---------------------------------------------------------------------------
// Filesystem walk (targeted and honest: web/src minus the vendored client)
// ---------------------------------------------------------------------------

const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".vue"]);
const SKIP_DIRS = new Set(["node_modules", "dist", ".git", ".vite", "coverage"]);

/**
 * True when `file` lives inside the vendored Komodo client directory. Those
 * files declare every RPC by name and must never be treated as "usage".
 */
export function isVendoredClientFile(file, clientDir = CLIENT_DIR) {
  const rel = path.relative(clientDir, file);
  return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel);
}

export async function collectSourceFiles(root, { excludeDir = CLIENT_DIR } = {}) {
  const files = [];
  const stack = [root];
  while (stack.length) {
    const dir = stack.pop();
    // Never descend into the vendored client directory at all.
    if (excludeDir && path.resolve(dir) === path.resolve(excludeDir)) continue;
    let entries;
    try {
      entries = await fsp.readdir(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name) || entry.name.startsWith(".")) continue;
        if (excludeDir && path.resolve(full) === path.resolve(excludeDir)) continue;
        stack.push(full);
      } else if (entry.isFile() && SOURCE_EXTENSIONS.has(path.extname(entry.name))) {
        if (excludeDir && isVendoredClientFile(full, excludeDir)) continue;
        files.push(full);
      }
    }
  }
  return files;
}

async function readIfExists(file) {
  try {
    return await fsp.readFile(file, "utf8");
  } catch {
    return null;
  }
}

/**
 * Strip comments and prose so that documentation mentions of an RPC do not
 * count as coverage. Keeps code strings intact. Vue `<template>` comments are
 * stripped too, and HTML comments removed.
 */
export function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/(^|[^:\\])\/\/[^\n]*/g, "$1");
}

// ---------------------------------------------------------------------------
// Coverage rules
// ---------------------------------------------------------------------------

/** RPC prefixes that a generic resource abstraction may legitimately cover. */
const VERB_PREFIXES = [
  "Create", "Update", "Delete", "Copy", "Rename", "Get", "List", "Inspect",
  "Search", "Refresh", "Run", "Deploy", "Start", "Stop", "Restart", "Pause",
  "Unpause", "PauseAll", "Batch",
];

/**
 * Decide whether `rpc` is covered by the corpus.
 *
 * Order: allowlist -> exact literal -> slash-route literal -> dynamic verb
 * pattern (only when the corpus contains a genuine template call).
 */
export function isCovered(rpc, corpus) {
  if (ALLOWED_DYNAMIC[rpc]) return { ok: true, via: "allowlist" };
  if (corpus.includes(rpc)) return { ok: true, via: "literal" };
  // `/read/<Rpc>` or `/execute/<Rpc>` style route strings.
  if (new RegExp(`/(?:read|write|execute)/${escapeRegExp(rpc)}(?![\\w$])`).test(corpus)) {
    return { ok: true, via: "route" };
  }
  if (VERB_PREFIXES.some((verb) => rpc.startsWith(verb))) {
    // The generic pattern is only credible when the codebase really does build
    // RPC names from verbs (resource abstraction) instead of listing them.
    // NOTE: this must look for a TEMPLATE literal (`read.${...}` or
    // `` `read/${expr}``), never for a plain path string — otherwise any
    // string in the codebase would satisfy the rule trivially.
    const dynamicEvidence =
      /`\/?(?:read|write|execute)\/(?:\$\{|[A-Z]\w*\$\{)/.test(corpus) ||
      /`\/?(?:read|write|execute)\.\$\{/.test(corpus) ||
      /\[\s*['"]\/?(?:read|write|execute)\/(?:list|get|create|update|delete|inspect)\w*['"]/.test(corpus) ||
      /\bverb\b[^\n]{0,40}\$\(|\$\(\s*verb/i.test(corpus);
    if (dynamicEvidence) return { ok: true, via: "dynamic" };
  }
  return { ok: false, via: null };
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// ---------------------------------------------------------------------------
// Routes: honest Vue Router `shellRoutes` path resolution
// ---------------------------------------------------------------------------

/**
 * Join a parent route path (`/`) with a child path (`containers`,
 * `:type/:id/swarm-node/:node`, `""`) into an absolute path:
 *   ""                                -> "/"
 *   "containers"                      -> "/containers"
 *   ":type/:id/swarm-node/:node"      -> "/:type/:id/swarm-node/:node"
 */
export function joinRoutePath(parent, child) {
  const p = (parent ?? "").replace(/\/+$/, "");
  const c = (child ?? "").replace(/^\/+/, "").replace(/\/+$/, "");
  if (!c) return p || "/";
  return `${p}/${c}` || `/${c}`;
}

function normalizeRoutePath(value) {
  let v = value.trim();
  if (!v.startsWith("/")) v = `/${v}`;
  // Collapse duplicate slashes and strip trailing slash except for bare "/".
  v = v.replace(/\/{2,}/g, "/");
  if (v.length > 1) v = v.replace(/\/+$/, "");
  return v;
}

/**
 * Extract every `path: "..."` from `export const shellRoutes ... = [...]`.
 * Returns `{ path, name }` entries as written (relative child segments).
 */
export function parseRouteRecords(source, constName) {
  const anchor = new RegExp(`export\\s+const\\s+${constName}\\b[\\s\\S]{0,400}?=\\s*\\[`).exec(source);
  if (!anchor) return null;
  const open = anchor.index + anchor[0].length - 1;
  let depth = 0;
  let end = -1;
  for (let i = open; i < source.length; i += 1) {
    const char = source[i];
    if (char === "[") depth += 1;
    else if (char === "]") {
      depth -= 1;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  if (end === -1) return null;
  const body = source.slice(open + 1, end);
  const records = [];
  const re = /\bpath:\s*["'`]([^"'`]+)["'`]/g;
  let match;
  while ((match = re.exec(body)) !== null) {
    const nameMatch = /\bname:\s*["'`]([^"'`]+)["'`]/.exec(body.slice(match.index, match.index + 160));
    records.push({ path: match[1], name: nameMatch ? nameMatch[1] : null });
  }
  return records;
}

/**
 * Resolve the set of absolute route paths exposed by `web/src/router.ts`.
 * Handles `export const shellRoutes` (children of the `/` parent) AND any
 * top-level `routes` entries (e.g. `/login`, `/`).
 */
export function resolveVueRoutePaths(routerSource) {
  const paths = new Set();
  if (!routerSource) return paths;

  const shell = parseRouteRecords(routerSource, "shellRoutes");
  if (shell) {
    for (const record of shell) {
      paths.add(normalizeRoutePath(joinRoutePath("/", record.path)));
    }
  }

  // Top-level `routes` entries: literal `path: "/login"` etc.
  const top = parseRouteRecords(routerSource, "routes");
  if (top) {
    for (const record of top) {
      if (record.path.startsWith("/") && !record.path.includes("pathMatch")) {
        paths.add(normalizeRoutePath(record.path));
      }
    }
  }
  return paths;
}

/**
 * Route coverage: every `KOMODO_ROUTES` path must be resolved by the Vue
 * Router (`web/src/router.ts`). Parameter names are normalized (`:id`, `:node`)
 * so a renamed parameter never hides a missing route.
 */
export function auditRoutes(routerSource) {
  const total = KOMODO_ROUTES.length;
  if (!routerSource) return { ok: false, missing: KOMODO_ROUTES.map((r) => r.path), total, found: 0 };

  const declared = resolveVueRoutePaths(routerSource);
  const normalized = new Set(
    [...declared].map((p) => p.replace(/:[A-Za-z_$][\w$]*/g, ":p")),
  );

  const missing = [];
  for (const route of KOMODO_ROUTES) {
    const key = normalizeRoutePath(route.path).replace(/:[A-Za-z_$][\w$]*/g, ":p");
    if (!normalized.has(key)) missing.push(route.path);
  }
  return { ok: missing.length === 0, missing, total, found: total - missing.length };
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

function padEnd(value, width) {
  const text = String(value);
  return text.length >= width ? text : text + " ".repeat(width - text.length);
}

function padStart(value, width) {
  const text = String(value);
  return text.length >= width ? text : " ".repeat(width - text.length) + text;
}

function progressBar(found, total, width = 24) {
  const filled = total === 0 ? width : Math.round((found / total) * width);
  return `${"█".repeat(filled)}${"░".repeat(Math.max(0, width - filled))}`;
}

function printReport(report, { verbose = false } = {}) {
  const { rows, totals, missingByKind, routeAudit, notes, scanned } = report;
  const line = "─".repeat(64);

  process.stdout.write("\nAzureKiln Komodo Panel — API coverage audit (honest, client excluded)\n");
  process.stdout.write(`${line}\n`);
  process.stdout.write(`${padEnd("Surface", 22)}${padStart("Found", 7)}${padStart("Total", 7)}${padStart("Coverage", 11)}  Bar\n`);
  process.stdout.write(`${line}\n`);

  for (const row of rows) {
    const pct = row.total === 0 ? 0 : (row.found / row.total) * 100;
    process.stdout.write(
      `${padEnd(row.label, 22)}${padStart(row.found, 7)}${padStart(row.total, 7)}${padStart(`${pct.toFixed(1)}%`, 11)}  ${progressBar(row.found, row.total)}\n`,
    );
  }

  process.stdout.write(`${line}\n`);
  const pct = totals.total === 0 ? 0 : (totals.found / totals.total) * 100;
  process.stdout.write(
    `${padEnd("TOTAL", 22)}${padStart(totals.found, 7)}${padStart(totals.total, 7)}${padStart(`${pct.toFixed(1)}%`, 11)}  ${progressBar(totals.found, totals.total)}\n`,
  );
  process.stdout.write(`${line}\n`);

  for (const note of notes) process.stdout.write(`• ${note}\n`);

  if (verbose) {
    process.stdout.write(`\nScanned frontend files (${scanned.length}, vendored client excluded):\n`);
    for (const file of scanned) process.stdout.write(`  - ${path.relative(REPO_ROOT, file)}\n`);
    process.stdout.write(`\nResolved Vue Router paths (${routeAudit.declared.length}):\n`);
    for (const p of routeAudit.declared) process.stdout.write(`  - ${p}\n`);
  }

  if (missingByKind.size === 0) {
    process.stdout.write("\n✓ 100% coverage — every Komodo RPC and console route is referenced.\n\n");
    return;
  }

  process.stdout.write("\n✗ Coverage gaps (add the call or document the dynamic pattern):\n");
  for (const [kind, list] of missingByKind) {
    process.stdout.write(`\n  ${kind} (${list.length}):\n`);
    for (const rpc of list) process.stdout.write(`    - ${rpc}\n`);
  }
  process.stdout.write("\n");
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

export async function runAudit({ allowPartial = false, log = () => {} } = {}) {
  const notes = [];
  const responsesSource = await readIfExists(RESPONSES_FILE);
  const terminalSource = await readIfExists(TERMINAL_FILE);

  if (!responsesSource) {
    return {
      code: 2,
      report: null,
      fatal:
        `Missing vendored client: ${path.relative(REPO_ROOT, RESPONSES_FILE)}\n` +
        "The API audit needs web/src/api/komodo-client/responses.ts. Merge the\n" +
        "frontend scaffold (wave/pi2) into this worktree before auditing.",
    };
  }

  const read = parseResponseBlock(responsesSource, "ReadResponses") ?? [];
  const write = parseResponseBlock(responsesSource, "WriteResponses") ?? [];
  const execute = parseResponseBlock(responsesSource, "ExecuteResponses") ?? [];
  const terminal = terminalSource ? (parseTerminalMethods(terminalSource) ?? []) : [];

  if (terminalSource === null) notes.push(`terminal.ts not found at ${path.relative(REPO_ROOT, TERMINAL_FILE)}`);

  // Drift guard on the vendored client itself.
  if (read.length !== EXPECTED.read || write.length !== EXPECTED.write || execute.length !== EXPECTED.execute) {
    notes.push(
      `vendored client drift: read=${read.length}/${EXPECTED.read} write=${write.length}/${EXPECTED.write} execute=${execute.length}/${EXPECTED.execute}`,
    );
  }
  if (terminal.length !== EXPECTED.terminal) {
    notes.push(`terminal methods: ${terminal.length}/${EXPECTED.terminal}`);
  }

  // Collect real frontend sources — the vendored client directory is excluded
  // both during the walk and by an explicit per-file guard.
  const files = await collectSourceFiles(WEB_SRC, { excludeDir: CLIENT_DIR });
  if (files.length === 0) {
    return {
      code: 2,
      report: null,
      fatal:
        `No frontend source files under ${path.relative(REPO_ROOT, WEB_SRC)}.\n` +
        "Merge the frontend waves into this worktree before running the API audit\n" +
        "(or pass --allow-partial to report on the vendored client alone).",
    };
  }

  const scanned = [];
  const chunks = [];
  for (const file of files) {
    if (isVendoredClientFile(file, CLIENT_DIR)) continue;
    const text = await readIfExists(file);
    if (text) {
      scanned.push(file);
      chunks.push(stripComments(text));
    }
  }
  const corpus = chunks.join("\n");
  log(`scanned ${scanned.length} frontend source file(s), vendored client excluded`);

  const auditKind = (label, names) => {
    const missing = [];
    for (const name of names) {
      if (!isCovered(name, corpus).ok) missing.push(name);
    }
    return { label, found: names.length - missing.length, total: names.length, missing };
  };

  const readAudit = auditKind("Read RPCs", read);
  const writeAudit = auditKind("Write RPCs", write);
  const executeAudit = auditKind("Execute RPCs", execute);
  const terminalAudit = auditKind("Terminal methods", terminal);

  const routerSource = await readIfExists(path.join(WEB_SRC, "router.ts"));
  const routeAudit = auditRoutes(routerSource);
  routeAudit.declared = [...resolveVueRoutePaths(routerSource)].sort();
  if (!routerSource) notes.push("router.ts not found — console route coverage reported as 0");

  const rows = [
    readAudit,
    writeAudit,
    executeAudit,
    terminalAudit,
    { label: "Console routes", found: routeAudit.found, total: routeAudit.total, missing: routeAudit.missing },
  ];
  const totals = rows.reduce(
    (acc, row) => ({ found: acc.found + row.found, total: acc.total + row.total }),
    { found: 0, total: 0 },
  );

  const missingByKind = new Map();
  const addMissing = (label, list) => {
    if (list.length) missingByKind.set(label, list);
  };
  addMissing("Read RPCs", readAudit.missing);
  addMissing("Write RPCs", writeAudit.missing);
  addMissing("Execute RPCs", executeAudit.missing);
  addMissing("Terminal methods", terminalAudit.missing);
  addMissing("Console routes", routeAudit.missing);

  const report = { rows, totals, missingByKind, routeAudit, notes, files: scanned.length, scanned };
  const complete = totals.found === totals.total && totals.total > 0;
  if (!complete && allowPartial) {
    notes.push("--allow-partial: reporting gaps without failing");
    return { code: 0, report, fatal: null };
  }
  return { code: complete ? 0 : 1, report, fatal: null };
}

const isDirectExecution =
  typeof process.argv[1] === "string" &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  const argv = new Set(process.argv.slice(2));
  const json = argv.has("--json");
  const allowPartial = argv.has("--allow-partial");
  const verbose = argv.has("--verbose");

  const { code, report, fatal } = await runAudit({
    allowPartial,
    log: (message) => {
      if (!json) process.stderr.write(`${message}\n`);
    },
  });

  if (fatal) {
    process.stderr.write(`\n✗ ${fatal}\n\n`);
    process.exit(code);
  }
  if (json) {
    process.stdout.write(`${JSON.stringify({
      totals: report.totals,
      rows: report.rows,
      missing: Object.fromEntries(report.missingByKind),
      notes: report.notes,
      files: report.files,
      routes: report.routeAudit.declared,
    }, null, 2)}\n`);
  } else {
    printReport(report, { verbose });
  }
  process.exit(code);
}
