/**
 * AzureKiln Komodo Panel — HTTP entry point.
 *
 * Listens on HOST:PORT (default 0.0.0.0:19204) and routes requests as:
 *   /panel/*          -> panel JSON endpoints
 *   Komodo prefixes   -> transparent HTTP/WS proxy to KOMODO_UPSTREAM
 *   everything else   -> web/dist static files + SPA fallback
 *
 * Exports `createPanelServer` so tests can bind port 0 without side effects;
 * starts automatically when executed directly.
 */

import http from "node:http";
import { pathToFileURL } from "node:url";

import { loadConfig, ConfigError } from "./config.js";
import { createLogger } from "./logger.js";
import { classifyRoute, handleHealth, handleRuntimeConfig, sendJson, normalizePathname } from "./routes.js";
import { proxyHttp, proxyUpgrade } from "./proxy.js";
import { serveStatic, staticDirState, resolveStaticPath, StaticError } from "./static.js";

/** Extract the bare hostname from a Host header (handles IPv6 and ports). */
function hostnameOfHostHeader(value) {
  const host = String(value ?? "").trim().toLowerCase();
  if (!host) return "";
  if (host.startsWith("[")) {
    const end = host.indexOf("]");
    return end === -1 ? host : host.slice(1, end);
  }
  const colon = host.lastIndexOf(":");
  return colon === -1 ? host : host.slice(0, colon);
}

/**
 * DNS-rebinding guard: when `ALLOWED_HOSTS` is configured, only those
 * hostnames (optionally with `:port`) are accepted.
 */
export function isHostAllowed(hostHeader, allowedHosts) {
  if (!allowedHosts || allowedHosts.length === 0) return true;
  const host = String(hostHeader ?? "").trim().toLowerCase();
  if (!host) return false;
  const hostname = hostnameOfHostHeader(host);
  for (const allowed of allowedHosts) {
    const entry = String(allowed).trim().toLowerCase();
    if (!entry) continue;
    if (entry === host || entry === hostname) return true;
    if (entry.startsWith("[") && entry.slice(1, -1) === hostname) return true;
  }
  return false;
}

/**
 * Create the panel HTTP server (not yet listening).
 */
export function createPanelServer(config = loadConfig(), { logger, probeUpstream } = {}) {
  const log = logger ?? createLogger({ level: config.logLevel });

  // Upgraded sockets are no longer tracked by the HTTP server's connection
  // list, so keep our own registry to guarantee a clean shutdown.
  const tunnels = new Set();

  const server = http.createServer((req, res) => {
    const rawUrl = req.url ?? "/";
    const url = new URL(rawUrl, `http://${req.headers.host ?? "localhost"}`);

    if (!isHostAllowed(req.headers.host, config.allowedHosts)) {
      sendJson(res, 421, { error: "Host not allowed", code: "HOST_NOT_ALLOWED" });
      log.warn("rejected disallowed Host header", { host: req.headers.host });
      return;
    }

    const kind = classifyRoute(rawUrl);

    if (kind === "panel") {
      const pathname = normalizePathname(rawUrl);
      if (pathname === "/panel/health") {
        handleHealth(req, res, config, log, { url, probeUpstream }).catch((error) => {
          log.error("health handler failed", { error });
          if (!res.headersSent) sendJson(res, 500, { error: "Internal Server Error", code: "INTERNAL_ERROR" });
        });
        return;
      }
      if (pathname === "/panel/runtime-config") {
        handleRuntimeConfig(req, res, config);
        return;
      }
      sendJson(res, 404, { error: "Not Found", code: "PANEL_ROUTE_NOT_FOUND" });
      return;
    }

    if (kind === "proxy") {
      proxyHttp(req, res, config, log);
      return;
    }

    serveStatic(req, res, config, log, rawUrl.split("?")[0]).catch((error) => {
      log.error("static handler failed", { error });
      if (!res.headersSent) sendJson(res, 500, { error: "Internal Server Error", code: "INTERNAL_ERROR" });
    });
  });

  // ---- WebSocket upgrade tunnel -------------------------------------------------
  server.on("upgrade", (req, clientSocket, head) => {
    const rawUrl = req.url ?? "/";
    if (!isHostAllowed(req.headers.host, config.allowedHosts)) {
      clientSocket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
      clientSocket.destroy();
      return;
    }

    const kind = classifyRoute(rawUrl);
    // Any proxied prefix with Upgrade: websocket is tunnelled; static and
    // panel paths are not upgradable.
    if (kind !== "proxy") {
      clientSocket.write("HTTP/1.1 404 Not Found\r\n\r\n");
      clientSocket.destroy();
      return;
    }

    proxyUpgrade(req, clientSocket, head, config, log);

    tunnels.add(clientSocket);
    clientSocket.once("close", () => tunnels.delete(clientSocket));
    clientSocket.once("error", () => tunnels.delete(clientSocket));
  });

  server.on("clientError", (error, socket) => {
    log.debug("client error", { error });
    if (socket.writable) socket.end("HTTP/1.1 400 Bad Request\r\n\r\n");
  });

  // Keep sockets alive long enough for WebSocket and streaming endpoints.
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 70_000;

  /** Destroy every tunnelled WebSocket so `server.close()` can settle. */
  server.destroyTunnels = () => {
    for (const socket of tunnels) socket.destroy();
    tunnels.clear();
  };

  // Upgraded sockets are invisible to `server.close()`. Destroy them first,
  // otherwise a WebSocket left open by a client would stall shutdown forever.
  const originalClose = server.close.bind(server);
  server.close = (callback) => {
    server.destroyTunnels();
    server.closeIdleConnections?.();
    return originalClose(callback);
  };

  return server;
}

function logStartup(config, logger, server) {
  const address = server.address();
  const host = typeof address === "object" && address ? `${address.address}:${address.port}` : `${config.host}:${config.port}`;
  logger.info("azurekiln-komodo-panel listening", { address: host, upstream: config.upstreamOrigin });
  const state = staticDirState(config.staticDir);
  if (state.indexExists) {
    logger.info("static directory ready", { staticDir: config.staticDir });
  } else {
    logger.warn("static directory missing SPA shell", { staticDir: config.staticDir, indexExists: state.indexExists });
  }
  if (config.upstreamInsecureTls) {
    logger.warn("KOMODO_UPSTREAM_INSECURE_TLS=true: upstream TLS certificate verification is disabled");
  }
  for (const warning of config.warnings ?? []) logger.warn(warning);
}

export function startPanelServer(config = loadConfig(), options = {}) {
  const logger = options.logger ?? createLogger({ level: config.logLevel });
  const server = createPanelServer(config, { ...options, logger });

  const shutdown = (signal) => {
    logger.info("shutting down", { signal });
    const forceExit = setTimeout(() => process.exit(0), 5000);
    forceExit.unref?.();
    // `server.close()` destroys upgraded tunnels and idle keep-alive sockets.
    server.close(() => process.exit(0));
  };

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));

  server.listen(config.port, config.host, () => logStartup(config, logger, server));
  return server;
}

const isDirectExecution =
  typeof process.argv[1] === "string" &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectExecution) {
  try {
    startPanelServer(loadConfig());
  } catch (error) {
    if (error instanceof ConfigError) {
      process.stderr.write(`[config] ${error.message}\n`);
      process.exit(1);
    }
    throw error;
  }
}

export { ConfigError, StaticError, resolveStaticPath };
