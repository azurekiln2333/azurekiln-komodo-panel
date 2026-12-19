/**
 * Environment driven configuration for the AzureKiln Komodo Panel proxy.
 *
 * Zero third-party dependencies: only `node:path` and `node:url` are used.
 * Every value is validated here so that `server/index.js` can trust the
 * resulting object and never re-parse raw environment strings.
 */

import path from "node:path";
import { fileURLToPath } from "node:url";

/** Absolute path of the repository root (the parent of `server/`). */
export const REPO_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

export class ConfigError extends Error {
  constructor(message, { variable = null } = {}) {
    super(message);
    this.name = "ConfigError";
    this.variable = variable;
  }
}

export const LOG_LEVELS = Object.freeze(["error", "warn", "info", "debug"]);

export const DEFAULTS = Object.freeze({
  host: "0.0.0.0",
  port: 19204,
  upstream: "http://127.0.0.1:9120",
  preserveHost: true,
  upstreamInsecureTls: false,
  staticDir: path.join(REPO_ROOT, "web", "dist"),
  allowedHosts: Object.freeze([]),
  requestTimeoutMs: 120000,
  defaultLocale: "zh-CN",
  logLevel: "info",
});

const TRUE_VALUES = new Set(["1", "true", "yes", "on"]);
const FALSE_VALUES = new Set(["0", "false", "no", "off", ""]);

/**
 * Parse a boolean-ish environment value.
 * Unknown values fall back to `fallback` instead of throwing, so a typo
 * never prevents the panel from booting.
 */
export function parseBoolean(value, fallback = false) {
  if (value === undefined || value === null) return fallback;
  if (typeof value === "boolean") return value;
  const text = String(value).trim().toLowerCase();
  if (TRUE_VALUES.has(text)) return true;
  if (FALSE_VALUES.has(text)) return false;
  return fallback;
}

/**
 * Validate and normalize `KOMODO_UPSTREAM`.
 *
 * Accepts only absolute `http:` / `https:` URLs. Embedded credentials are
 * rejected (they would leak through logs and `Location` headers), and the
 * trailing slash is stripped so path concatenation stays predictable.
 */
export function normalizeUpstream(raw) {
  const variable = "KOMODO_UPSTREAM";
  const text = String(raw ?? "").trim();
  if (!text) {
    throw new ConfigError(`${variable} must not be empty`, { variable });
  }

  let url;
  try {
    url = new URL(text);
  } catch {
    throw new ConfigError(
      `${variable} is not a valid absolute URL: ${text}`,
      { variable },
    );
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new ConfigError(
      `${variable} must use the http or https scheme, received "${url.protocol}"`,
      { variable },
    );
  }

  if (url.username || url.password) {
    throw new ConfigError(
      `${variable} must not contain embedded credentials (username/password)`,
      { variable },
    );
  }

  const basePath = url.pathname.replace(/\/+$/, "");
  const origin = `${url.protocol}//${url.host}`;

  return {
    upstream: `${origin}${basePath}`,
    upstreamOrigin: origin,
    upstreamBasePath: basePath,
    upstreamUrl: new URL(`${origin}/`),
    upstreamProtocol: url.protocol,
    upstreamHost: url.host,
    upstreamHostname: url.hostname,
    upstreamPort: url.port
      ? Number(url.port)
      : url.protocol === "https:"
        ? 443
        : 80,
  };
}

function parsePort(value) {
  const text = String(value ?? "").trim();
  if (!/^\d+$/.test(text)) {
    throw new ConfigError(
      `PORT must be an integer between 0 and 65535, received "${text}"`,
      { variable: "PORT" },
    );
  }
  const port = Number(text);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new ConfigError(
      `PORT must be an integer between 0 and 65535, received "${text}"`,
      { variable: "PORT" },
    );
  }
  return port;
}

function parseTimeout(value) {
  const text = String(value ?? "").trim();
  if (!/^\d+$/.test(text)) {
    throw new ConfigError(
      `REQUEST_TIMEOUT_MS must be a non-negative integer, received "${text}"`,
      { variable: "REQUEST_TIMEOUT_MS" },
    );
  }
  return Number(text);
}

function parseAllowedHosts(value) {
  if (Array.isArray(value)) {
    return value.map((host) => String(host).trim().toLowerCase()).filter(Boolean);
  }
  return String(value ?? "")
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);
}

function resolveStaticDir(value) {
  const text = String(value ?? "").trim();
  if (!text) return DEFAULTS.staticDir;
  return path.isAbsolute(text) ? path.normalize(text) : path.resolve(REPO_ROOT, text);
}

function pick(overrides, env, key, envName) {
  if (Object.hasOwn(overrides, key) && overrides[key] !== undefined) {
    return { value: overrides[key], source: "override" };
  }
  const raw = env ? env[envName] : undefined;
  if (raw === undefined || raw === null || raw === "") {
    return { value: undefined, source: "default" };
  }
  return { value: raw, source: "env" };
}

/**
 * Build the immutable panel configuration.
 *
 * Precedence: explicit `overrides` > `env` > `DEFAULTS`.
 * `overrides` exists so tests can bind `port: 0` and a temporary
 * `staticDir` without mutating `process.env`.
 */
export function loadConfig(env = process.env, { overrides = {} } = {}) {
  const warnings = [];

  const host = String(pick(overrides, env, "host", "HOST").value ?? DEFAULTS.host);

  const rawPort = pick(overrides, env, "port", "PORT").value;
  const port =
    rawPort === undefined
      ? DEFAULTS.port
      : typeof rawPort === "number"
        ? rawPort
        : parsePort(rawPort);
  if (typeof rawPort === "number" && (!Number.isInteger(rawPort) || rawPort < 0 || rawPort > 65535)) {
    throw new ConfigError(
      `port must be an integer between 0 and 65535, received "${rawPort}"`,
      { variable: "PORT" },
    );
  }

  // An explicitly set but empty KOMODO_UPSTREAM is a mistake, not a default:
  // silently pointing at 127.0.0.1:9120 would hide a broken deployment.
  const rawUpstream = Object.hasOwn(overrides, "upstream") && overrides.upstream !== undefined
    ? overrides.upstream
    : env && Object.hasOwn(env, "KOMODO_UPSTREAM")
      ? env.KOMODO_UPSTREAM
      : undefined;
  const upstream = normalizeUpstream(rawUpstream ?? DEFAULTS.upstream);

  const preserveHost = parseBoolean(
    pick(overrides, env, "preserveHost", "KOMODO_PRESERVE_HOST").value,
    DEFAULTS.preserveHost,
  );

  // Only the literal string "true" opts out of TLS verification.
  const rawInsecure = pick(
    overrides,
    env,
    "upstreamInsecureTls",
    "KOMODO_UPSTREAM_INSECURE_TLS",
  ).value;
  const upstreamInsecureTls =
    typeof rawInsecure === "boolean"
      ? rawInsecure
      : String(rawInsecure ?? "").trim() === "true";

  const staticDir = resolveStaticDir(
    pick(overrides, env, "staticDir", "STATIC_DIR").value ?? DEFAULTS.staticDir,
  );

  const allowedHosts = parseAllowedHosts(
    pick(overrides, env, "allowedHosts", "ALLOWED_HOSTS").value ?? [],
  );

  const rawTimeout = pick(overrides, env, "requestTimeoutMs", "REQUEST_TIMEOUT_MS").value;
  const requestTimeoutMs =
    rawTimeout === undefined
      ? DEFAULTS.requestTimeoutMs
      : typeof rawTimeout === "number"
        ? rawTimeout
        : parseTimeout(rawTimeout);
  if (!Number.isInteger(requestTimeoutMs) || requestTimeoutMs < 0) {
    throw new ConfigError(
      `requestTimeoutMs must be a non-negative integer, received "${rawTimeout}"`,
      { variable: "REQUEST_TIMEOUT_MS" },
    );
  }

  const defaultLocale = String(
    pick(overrides, env, "defaultLocale", "DEFAULT_LOCALE").value ?? DEFAULTS.defaultLocale,
  ).trim() || DEFAULTS.defaultLocale;

  const rawLogLevel = String(
    pick(overrides, env, "logLevel", "LOG_LEVEL").value ?? DEFAULTS.logLevel,
  ).trim().toLowerCase();
  const logLevel = LOG_LEVELS.includes(rawLogLevel) ? rawLogLevel : DEFAULTS.logLevel;
  if (logLevel !== rawLogLevel) {
    warnings.push(
      `LOG_LEVEL "${rawLogLevel}" is not one of ${LOG_LEVELS.join(", ")}; using "${logLevel}"`,
    );
  }

  return Object.freeze({
    host,
    port,
    ...upstream,
    preserveHost,
    upstreamInsecureTls,
    staticDir,
    allowedHosts: Object.freeze(allowedHosts),
    requestTimeoutMs,
    defaultLocale,
    logLevel,
    warnings: Object.freeze(warnings),
  });
}
