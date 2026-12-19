/**
 * Transparent HTTP/HTTPS reverse proxy + raw WebSocket upgrade tunnel.
 *
 * Zero third-party dependencies (`node:http`, `node:https`, `node:net`,
 * `node:tls`, `node:stream`).
 *
 * Streaming contract: request and response bodies are piped, never buffered,
 * so `POST /terminal/execute` delivers each output chunk immediately.
 */

import http from "node:http";
import https from "node:https";
import net from "node:net";
import tls from "node:tls";

/** Hop-by-hop headers (RFC 9110 s7.6.1) stripped on both directions. */
const HOP_BY_HOP = new Set([
  "connection",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);

/** Paths that must never be subject to a request timeout (streaming). */
const STREAMING_PATH = /^\/(terminal\/execute|ws(\/|$))/;

function headerList(value) {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [String(value)];
}

function remoteIpOf(req) {
  // `socket.remoteAddress` may be IPv4-mapped IPv6 (`::ffff:127.0.0.1`).
  return (req.socket?.remoteAddress ?? "").replace(/^::ffff:/, "");
}

function forwardedFor(req) {
  const incoming = headerList(req.headers["x-forwarded-for"])
    .flatMap((value) => String(value).split(","))
    .map((value) => value.trim())
    .filter(Boolean);
  const ip = remoteIpOf(req);
  if (ip && !incoming.includes(ip)) incoming.push(ip);
  return incoming.join(", ");
}

function forwardedProto(req) {
  const existing = headerList(req.headers["x-forwarded-proto"])[0];
  if (existing) return String(existing).split(",")[0].trim();
  return req.socket?.encrypted ? "https" : "http";
}

/**
 * Build the header object sent upstream.
 *
 * - strips hop-by-hop headers
 * - preserves Cookie / Authorization / X-API-* verbatim
 * - appends X-Forwarded-For, sets X-Real-IP / X-Forwarded-Proto /
 *   X-Forwarded-Host, and optionally keeps the original Host header
 */
export function buildUpstreamHeaders(req, config) {
  const headers = {};
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    const lower = name.toLowerCase();
    if (HOP_BY_HOP.has(lower)) continue;
    headers[lower] = value;
  }

  const originalHost = headerList(req.headers.host)[0];
  if (config.preserveHost && originalHost) {
    headers.host = originalHost;
  } else {
    headers.host = config.upstreamHost;
  }

  headers["x-forwarded-for"] = forwardedFor(req);
  headers["x-forwarded-proto"] = forwardedProto(req);
  if (originalHost) headers["x-forwarded-host"] = originalHost;
  if (!headers["x-real-ip"]) headers["x-real-ip"] = remoteIpOf(req);

  return headers;
}

/**
 * Headers that must not be copied back to the client.
 * `connection`-nominated headers are added per response.
 */
function filterResponseHeaders(upstreamHeaders) {
  const connectionNominated = new Set(
    headerList(upstreamHeaders.connection)
      .flatMap((value) => String(value).split(","))
      .map((value) => value.trim().toLowerCase())
      .filter(Boolean),
  );

  const out = {};
  for (const [name, value] of Object.entries(upstreamHeaders)) {
    if (value === undefined) continue;
    const lower = name.toLowerCase();
    if (HOP_BY_HOP.has(lower) || connectionNominated.has(lower)) continue;
    out[lower] = value;
  }
  return out;
}

function upstreamTransport(config) {
  const isHttps = config.upstreamProtocol === "https:";
  return {
    isHttps,
    transport: isHttps ? https : http,
    options: {
      protocol: config.upstreamProtocol,
      hostname: config.upstreamHostname,
      port: config.upstreamPort,
      // `host` is intentionally NOT set: Node prefers it over `hostname`, and
      // `upstreamHost` carries the `:port` suffix (`127.0.0.1:9120`).
      ...(isHttps
        ? { rejectUnauthorized: !config.upstreamInsecureTls, servername: config.upstreamHostname }
        : {}),
    },
  };
}

function upstreamTarget(config, rawUrl) {
  // Keep the raw path including query string; prepend any upstream base path.
  const basePath = config.upstreamBasePath || "";
  if (!basePath) return rawUrl;
  return `${basePath}${rawUrl.startsWith("/") ? rawUrl : `/${rawUrl}`}`;
}

function sendProxyError(res, status, code, config, logger, error) {
  if (res.headersSent || res.writableEnded) return;
  const payload = {
    error: "Upstream Komodo Core unreachable",
    code,
    upstream: config.upstream,
  };
  const body = Buffer.from(JSON.stringify(payload));
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": String(body.length),
    "cache-control": "no-store",
  });
  res.end(body);
  logger?.warn("proxy request failed", { status, code, error });
}

/**
 * Proxy a single HTTP request to `KOMODO_UPSTREAM`.
 */
export function proxyHttp(req, res, config, logger) {
  const { transport, options } = upstreamTransport(config);
  const path = upstreamTarget(config, req.url ?? "/");
  const streaming = STREAMING_PATH.test(String(req.url ?? "").split("?")[0]);

  const upstreamReq = transport.request(
    {
      ...options,
      method: req.method,
      path,
      headers: buildUpstreamHeaders(req, config),
    },
    (upstreamRes) => {
      const headers = filterResponseHeaders(upstreamRes.headers);
      res.writeHead(upstreamRes.statusCode ?? 502, upstreamRes.statusMessage, headers);
      // Flush headers immediately for chunked streaming endpoints.
      res.flushHeaders?.();
      upstreamRes.pipe(res);
      upstreamRes.on("error", (error) => {
        logger?.debug("upstream response stream error", { error });
        res.destroy(error);
      });
    },
  );

  let timedOut = false;
  const timeoutMs = streaming ? 0 : Number(config.requestTimeoutMs ?? 0);
  if (timeoutMs > 0) {
    upstreamReq.setTimeout(timeoutMs, () => {
      timedOut = true;
      upstreamReq.destroy(new Error("Upstream request timed out"));
    });
  }

  upstreamReq.on("error", (error) => {
    if (res.writableEnded) return;
    const status = timedOut || error?.code === "ETIMEDOUT" ? 504 : 502;
    const code = status === 504 ? "UPSTREAM_TIMEOUT" : "UPSTREAM_UNREACHABLE";
    sendProxyError(res, status, code, config, logger, error);
  });

  // Client aborted early: cancel the upstream request instead of leaking it.
  // NOTE: do NOT listen on `req.on('close')` — for a bodyless GET it fires as
  // soon as the request message is complete (i.e. before the response lands).
  req.on("aborted", () => upstreamReq.destroy());
  res.on("close", () => {
    if (!res.writableEnded && !upstreamReq.destroyed) upstreamReq.destroy();
  });

  req.on("error", (error) => {
    logger?.debug("client request stream error", { error });
    upstreamReq.destroy();
  });

  // Unbuffered request streaming (chunked bodies pass straight through).
  req.pipe(upstreamReq);
  return upstreamReq;
}

/**
 * Construct the raw HTTP/1.1 request line + headers for a WebSocket upgrade.
 * `Upgrade` / `Connection` and every `Sec-WebSocket-*` header are preserved.
 */
export function buildUpgradeRequest(req, config) {
  const ipList = forwardedFor(req).split(",").filter(Boolean);
  const forwardedHeaders = {
    "x-forwarded-for": ipList.join(", "),
    "x-forwarded-proto": forwardedProto(req),
    "x-forwarded-host": headerList(req.headers.host)[0] ?? config.upstreamHost,
    "x-real-ip": ipList[0] ?? "",
  };

  const lines = [`${req.method ?? "GET"} ${req.url ?? "/"} HTTP/1.1`];

  const seen = new Set();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    const lower = name.toLowerCase();
    if (lower in forwardedHeaders) continue;
    if (lower === "host") {
      const host = config.preserveHost ? headerList(value)[0] : config.upstreamHost;
      lines.push(`Host: ${host}`);
      seen.add("host");
      continue;
    }
    for (const item of headerList(value)) lines.push(`${name}: ${item}`);
  }

  if (!seen.has("host")) lines.push(`Host: ${config.upstreamHost}`);
  for (const [name, value] of Object.entries(forwardedHeaders)) {
    if (!value) continue;
    lines.push(`${name}: ${value}`);
  }

  return `${lines.join("\r\n")}\r\n\r\n`;
}

/**
 * Tunnel a WebSocket upgrade to the upstream over raw TCP (or TLS).
 */
export function proxyUpgrade(req, clientSocket, head, config, logger) {
  const isHttps = config.upstreamProtocol === "https:";
  const connectOptions = {
    host: config.upstreamHostname,
    port: config.upstreamPort,
  };
  if (isHttps) {
    connectOptions.servername = config.upstreamHostname;
    connectOptions.rejectUnauthorized = !config.upstreamInsecureTls;
  }

  const upstreamSocket = isHttps
    ? tls.connect(connectOptions)
    : net.connect(connectOptions);

  let connected = false;
  let failed = false;

  const fail = (reason) => {
    if (failed) return;
    failed = true;
    logger?.warn("websocket upstream failed", { reason });
    if (!connected && !clientSocket.destroyed) {
      clientSocket.write("HTTP/1.1 502 Bad Gateway\r\n\r\n");
    }
    clientSocket.destroy();
    upstreamSocket.destroy();
  };

  const readyEvent = isHttps ? "secureConnect" : "connect";

  upstreamSocket.once(readyEvent, () => {
    connected = true;
    upstreamSocket.write(buildUpgradeRequest(req, config));
    if (head && head.length) upstreamSocket.write(head);

    upstreamSocket.pipe(clientSocket, { end: true });
    clientSocket.pipe(upstreamSocket, { end: true });
  });

  upstreamSocket.on("error", fail);
  upstreamSocket.on("close", () => {
    if (!clientSocket.destroyed) clientSocket.destroy();
  });

  clientSocket.on("error", () => upstreamSocket.destroy());
  clientSocket.on("close", () => upstreamSocket.destroy());

  return upstreamSocket;
}

export { remoteIpOf, forwardedFor, forwardedProto };
