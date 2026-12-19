/**
 * Route ownership split between panel-owned endpoints, transparently
 * proxied Komodo Core endpoints, and the SPA static server.
 *
 * `classifyRoute` is deliberately a pure function so `server/index.js`
 * and the tests agree on a single source of truth.
 */

export const PANEL_PREFIX = "/panel";

/**
 * Komodo Core backend prefixes. Exact match OR prefix followed by `/`
 * (e.g. `/user` matches, `/users-guide.html` does not).
 */
export const PROXIED_PREFIXES = Object.freeze([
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
]);

/** Panel-owned JSON endpoints. */
export const PANEL_ENDPOINTS = Object.freeze({
  health: "/panel/health",
  runtimeConfig: "/panel/runtime-config",
});

/**
 * Normalize a raw request target into a pathname without query string.
 * Percent-encoded slashes and dot segments are resolved so a crafted
 * `/read/..%2f..%2fetc/passwd` cannot dodge prefix classification.
 */
export function normalizePathname(rawUrl) {
  let pathname = String(rawUrl ?? "/");
  const queryIndex = pathname.indexOf("?");
  if (queryIndex !== -1) pathname = pathname.slice(0, queryIndex);
  try {
    pathname = decodeURIComponent(pathname);
  } catch {
    // Keep the raw value when the percent-encoding is malformed.
  }
  const segments = [];
  for (const segment of pathname.split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") {
      segments.pop();
      continue;
    }
    segments.push(segment);
  }
  return `/${segments.join("/")}`;
}

export function matchesPrefix(pathname, prefix) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isProxiedPath(pathname) {
  const normalized = normalizePathname(pathname);
  for (const prefix of PROXIED_PREFIXES) {
    if (matchesPrefix(normalized, prefix)) return true;
  }
  return false;
}

export function isPanelPath(pathname) {
  const normalized = normalizePathname(pathname);
  return matchesPrefix(normalized, PANEL_PREFIX);
}

/**
 * Classify a request target.
 *
 * @returns {"panel" | "proxy" | "static"}
 */
export function classifyRoute(rawUrl) {
  const pathname = normalizePathname(rawUrl);
  if (isPanelPath(pathname)) return "panel";
  if (isProxiedPath(pathname)) return "proxy";
  return "static";
}

/** Build a JSON response with no-store caching. */
export function sendJson(res, status, payload, extraHeaders = {}) {
  const body = Buffer.from(JSON.stringify(payload));
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": String(body.length),
    "cache-control": "no-store",
    ...extraHeaders,
  });
  res.end(body);
}

/**
 * `GET /panel/health`
 *
 * Never touches the upstream unless `?checkUpstream=1` is requested.
 */
export async function handleHealth(req, res, config, logger, extras = {}) {
  const { url, probeUpstream } = extras;
  const payload = {
    ok: true,
    service: "azurekiln-komodo-panel",
    port: config.port,
    uptimeSec: Math.round(process.uptime()),
  };

  const checkUpstream = url?.searchParams?.get("checkUpstream");
  if (checkUpstream === "1" || checkUpstream === "true") {
    const probe = typeof probeUpstream === "function"
      ? probeUpstream
      : defaultProbeUpstream;
    const result = await probe(config, logger);
    payload.upstreamReachable = Boolean(result.ok);
    if (result.ok) payload.coreVersion = result.version;
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    sendJson(res, 405, { error: "Method Not Allowed", code: "METHOD_NOT_ALLOWED" }, { allow: "GET, HEAD" });
    return;
  }
  sendJson(res, 200, payload);
}

/** `GET /panel/runtime-config` */
export function handleRuntimeConfig(req, res, config) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    sendJson(res, 405, { error: "Method Not Allowed", code: "METHOD_NOT_ALLOWED" }, { allow: "GET, HEAD" });
    return;
  }
  sendJson(res, 200, {
    defaultLocale: config.defaultLocale,
    upstreamConfigured: true,
  });
}

/** Probe `GET ${upstream}/version` with a 3 second budget. */
export async function defaultProbeUpstream(config, logger, timeoutMs = 3000) {
  const url = `${config.upstream}/version`;
  try {
    const response = await fetch(url, {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(timeoutMs),
    });
    const version = (await response.text()).trim().slice(0, 64);
    return { ok: response.ok, version: response.ok ? version : undefined };
  } catch (error) {
    logger?.debug("upstream probe failed", { error });
    return { ok: false };
  }
}
