#!/usr/bin/env node
/**
 * End-to-end smoke test for the panel on port 19204.
 *
 * Starts a mock Komodo Core upstream (HTTP + WebSocket) on an ephemeral
 * loopback port that behaves like `9120`, then boots the REAL panel server
 * (`createPanelServer` from `server/index.js`) on `19204` — falling back to an
 * ephemeral port only when 19204 is already in use — and verifies:
 *
 *   1. GET  /panel/health?checkUpstream=1     -> ok + upstreamReachable + coreVersion
 *   2. GET  / and /servers/123                -> SPA fallback, Cache-Control: no-cache
 *   3. GET  /auth/oidc/login                  -> 302 Location + 2 Set-Cookie headers
 *   4. POST /read/GetCoreInfo                 -> { title: "Komodo" }
 *   5. POST /terminal/execute                 -> chunked lines ending __KOMODO_EXIT_CODE:0
 *   6. WS   /ws/update                        -> LOGGED_IN + bidirectional frame echo
 *   7. WS   /ws/terminal?target[type]=Server… -> LOGGED_IN + bidirectional frame echo
 *
 * Usage:
 *   node scripts/smoke-test-19204.mjs [--allow-mock-dist] [--port 19204]
 *
 * `--allow-mock-dist` lets the test create a temporary `web/dist` shell when
 * the production build is absent (useful before `npm run build` has run).
 *
 * Zero third-party dependencies, Node >= 22.
 */

import crypto from "node:crypto";
import fsp from "node:fs/promises";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { loadConfig } from "../server/config.js";
import { createPanelServer } from "../server/index.js";
import { createLogger } from "../server/logger.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(HERE, "..");

const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
const DEFAULT_PORT = 19204;

/** Silent logger: the smoke test owns stdout for its report. */
const logger = createLogger({ level: "error", sink: () => {}, errorSink: () => {} });

// ---------------------------------------------------------------------------
// WebSocket framing helpers (raw sockets, no dependencies)
// ---------------------------------------------------------------------------

function acceptKey(key) {
  return crypto.createHash("sha1").update(key + WS_GUID).digest("base64");
}

/** Server -> client frame (unmasked). */
function encodeServerFrame(text) {
  const payload = Buffer.from(text);
  if (payload.length < 126) {
    return Buffer.concat([Buffer.from([0x81, payload.length]), payload]);
  }
  const header = Buffer.alloc(4);
  header[0] = 0x81;
  header[1] = 126;
  header.writeUInt16BE(payload.length, 2);
  return Buffer.concat([header, payload]);
}

/** Client -> server frame (masked). */
function encodeClientFrame(text) {
  const payload = Buffer.from(text);
  const mask = crypto.randomBytes(4);
  const masked = Buffer.from(payload);
  for (let i = 0; i < masked.length; i += 1) masked[i] ^= mask[i & 3];
  const header = payload.length < 126
    ? Buffer.from([0x81, payload.length | 0x80])
    : (() => {
        const h = Buffer.alloc(4);
        h[0] = 0x81;
        h[1] = 0x80 | 126;
        h.writeUInt16BE(payload.length, 2);
        return h;
      })();
  return Buffer.concat([header, mask, masked]);
}

/** Decode one unmasked server frame from the head of `buffer`. */
function decodeServerFrame(buffer) {
  if (buffer.length < 2) return null;
  const opcode = buffer[0] & 0x0f;
  const masked = (buffer[1] & 0x80) !== 0;
  let len = buffer[1] & 0x7f;
  let offset = 2;
  if (len === 126) {
    if (buffer.length < 4) return null;
    len = buffer.readUInt16BE(2);
    offset = 4;
  } else if (len === 127) {
    if (buffer.length < 10) return null;
    len = Number(buffer.readBigUInt64BE(2));
    offset = 10;
  }
  if (masked) offset += 4;
  if (buffer.length < offset + len) return null;
  const payload = buffer.subarray(offset, offset + len);
  return { opcode, payload, consumed: offset + len };
}

function closeFrame() {
  return Buffer.from([0x88, 0x80, 0, 0, 0, 0]);
}

// ---------------------------------------------------------------------------
// Mock Komodo Core upstream
// ---------------------------------------------------------------------------

async function startMockCore() {
  const openSockets = new Set();
  const seen = { upgrades: [], requests: [] };

  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      const body = Buffer.concat(chunks).toString("utf8");
      const pathname = (req.url ?? "/").split("?")[0];
      seen.requests.push({ method: req.method, url: req.url, headers: { ...req.headers } });

      if (pathname === "/version") {
        res.writeHead(200, { "content-type": "text/plain" });
        res.end("2.4.0");
        return;
      }

      if (pathname === "/auth/oidc/login") {
        res.setHeader("set-cookie", [
          "komodo_state=smoke-state; Path=/; HttpOnly; SameSite=Lax",
          "komodo_pkce=smoke-pkce; Path=/; HttpOnly; Secure",
        ]);
        res.writeHead(302, { location: "https://idp.example.com/authorize" });
        res.end();
        return;
      }

      if (pathname === "/read/GetCoreInfo") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ title: "Komodo" }));
        return;
      }

      if (pathname === "/terminal/execute") {
        res.writeHead(200, {
          "content-type": "text/plain; charset=utf-8",
          "transfer-encoding": "chunked",
        });
        res.write("line-1\n");
        setTimeout(() => res.write("line-2\n"), 80);
        setTimeout(() => res.write("__KOMODO_EXIT_CODE:0\n"), 160);
        setTimeout(() => res.end(), 200);
        return;
      }

      res.writeHead(404, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "not found", path: req.url, body }));
    });
  });

  server.on("upgrade", (req, socket) => {
    openSockets.add(socket);
    socket.once("close", () => openSockets.delete(socket));
    seen.upgrades.push({ url: req.url, headers: { ...req.headers } });

    const key = req.headers["sec-websocket-key"];
    if (!key) {
      socket.end("HTTP/1.1 400 Bad Request\r\n\r\n");
      return;
    }
    socket.write(
      "HTTP/1.1 101 Switching Protocols\r\n" +
        "Upgrade: websocket\r\n" +
        "Connection: Upgrade\r\n" +
        `Sec-WebSocket-Accept: ${acceptKey(key)}\r\n` +
        "\r\n",
    );
    socket.write(encodeServerFrame("LOGGED_IN"));

    let buffer = Buffer.alloc(0);
    socket.on("data", (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      for (;;) {
        // Client frames are masked; decode them to echo the payload.
        if (buffer.length < 2) break;
        const opcode = buffer[0] & 0x0f;
        const masked = (buffer[1] & 0x80) !== 0;
        let len = buffer[1] & 0x7f;
        let offset = 2;
        if (len === 126) {
          if (buffer.length < 4) break;
          len = buffer.readUInt16BE(2);
          offset = 4;
        }
        const maskOffset = offset;
        const dataOffset = masked ? offset + 4 : offset;
        if (buffer.length < dataOffset + len) break;
        const payload = Buffer.from(buffer.subarray(dataOffset, dataOffset + len));
        if (masked) {
          const mask = buffer.subarray(maskOffset, maskOffset + 4);
          for (let i = 0; i < payload.length; i += 1) payload[i] ^= mask[i & 3];
        }
        buffer = buffer.subarray(dataOffset + len);
        if (opcode === 0x8) {
          socket.end();
          return;
        }
        socket.write(encodeServerFrame(`ECHO:${payload.toString("utf8")}`));
      }
    });
    socket.on("error", () => {});
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();

  return {
    port,
    upstream: `http://127.0.0.1:${port}`,
    seen,
    close: async () => {
      for (const socket of openSockets) socket.destroy();
      openSockets.clear();
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

// ---------------------------------------------------------------------------
// Panel startup on 19204 (ephemeral fallback only on EADDRINUSE)
// ---------------------------------------------------------------------------

async function ensureDist({ allowMockDist }) {
  const distDir = path.join(REPO_ROOT, "web", "dist");
  const indexFile = path.join(distDir, "index.html");
  try {
    await fsp.access(indexFile);
    return { staticDir: distDir, mock: false };
  } catch {
    if (!allowMockDist) {
      throw new Error(
        "web/dist/index.html not found. Run `npm run build` first, or pass --allow-mock-dist.",
      );
    }
    const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "komodo-panel-smoke-dist-"));
    await fsp.mkdir(path.join(dir, "assets"), { recursive: true });
    await fsp.writeFile(indexFile.replace(distDir, dir), "<!doctype html><html><body><div id=\"app\"></div></body></html>");
    await fsp.writeFile(path.join(dir, "assets", "app-smoke.js"), "console.log('smoke');\n");
    return { staticDir: dir, mock: true, temp: dir };
  }
}

function listen(server, port, host) {
  return new Promise((resolve, reject) => {
    const onError = (error) => {
      server.removeListener("listening", onListening);
      reject(error);
    };
    const onListening = () => {
      server.removeListener("error", onError);
      resolve();
    };
    server.once("error", onError);
    server.once("listening", onListening);
    server.listen(port, host);
  });
}

async function startPanel({ upstream, staticDir, preferredPort }) {
  const base = { host: "127.0.0.1", staticDir };

  const tryPort = async (port) => {
    const config = loadConfig(
      { KOMODO_UPSTREAM: upstream },
      { overrides: { ...base, port } },
    );
    const server = createPanelServer(config, { logger });
    try {
      await listen(server, port, "127.0.0.1");
      const address = server.address();
      return { server, config, port: address.port };
    } catch (error) {
      server.close();
      throw error;
    }
  };

  try {
    const started = await tryPort(preferredPort);
    return { ...started, fallback: false };
  } catch (error) {
    if (error?.code !== "EADDRINUSE") throw error;
    const started = await tryPort(0);
    return { ...started, fallback: true };
  }
}

// ---------------------------------------------------------------------------
// Client helpers
// ---------------------------------------------------------------------------

function rawRequest(port, { method = "GET", path: requestPath, headers = {}, body = null } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: "127.0.0.1",
        port,
        method,
        path: requestPath,
        headers: { ...headers, ...(body ? { "content-length": Buffer.byteLength(body) } : {}) },
      },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            setCookie: res.headers["set-cookie"] ?? [],
            body: Buffer.concat(chunks).toString("utf8"),
          });
        });
      },
    );
    req.on("error", reject);
    if (body) req.write(body);
    req.end();
  });
}

function rawWebSocket(port, requestPath, headers = {}) {
  return new Promise((resolve, reject) => {
    const socket = net.connect(port, "127.0.0.1");
    const key = crypto.randomBytes(16).toString("base64");
    let buffer = Buffer.alloc(0);
    let handshake = false;
    const frames = [];
    const waiters = [];

    const notify = () => {
      while (waiters.length && frames.length > waiters[0].index) {
        const waiter = waiters.shift();
        clearTimeout(waiter.timer);
        waiter.resolve(frames[waiter.index]);
      }
    };

    socket.on("connect", () => {
      const lines = [
        `GET ${requestPath} HTTP/1.1`,
        `Host: 127.0.0.1:${port}`,
        "Upgrade: websocket",
        "Connection: Upgrade",
        `Sec-WebSocket-Key: ${key}`,
        "Sec-WebSocket-Version: 13",
        ...Object.entries(headers).map(([name, value]) => `${name}: ${value}`),
        "", "",
      ];
      socket.write(lines.join("\r\n"));
    });

    socket.on("data", (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      if (!handshake) {
        const end = buffer.indexOf("\r\n\r\n");
        if (end === -1) return;
        handshake = true;
        const head = buffer.subarray(0, end).toString("utf8");
        buffer = buffer.subarray(end + 4);
        resolve({
          head,
          socket,
          send: (text) => socket.write(encodeClientFrame(text)),
          close: () => socket.destroy(),
          waitForFrame: (index) =>
            new Promise((resolveFrame, rejectFrame) => {
              if (frames.length > index) {
                resolveFrame(frames[index]);
                return;
              }
              const timer = setTimeout(
                () => rejectFrame(new Error(`timed out waiting for frame #${index}`)),
                3000,
              );
              waiters.push({ index, resolve: resolveFrame, timer });
            }),
        });
      }
      for (;;) {
        const decoded = decodeServerFrame(buffer);
        if (!decoded) break;
        buffer = buffer.subarray(decoded.consumed);
        if (decoded.opcode === 0x8) {
          socket.end();
          return;
        }
        frames.push(decoded.payload.toString("utf8"));
        notify();
      }
    });

    socket.on("error", reject);
  });
}

// ---------------------------------------------------------------------------
// Checks
// ---------------------------------------------------------------------------

class Checker {
  constructor() {
    this.results = [];
  }

  async check(label, fn) {
    try {
      const detail = await fn();
      this.results.push({ ok: true, label, detail: detail ?? "" });
      process.stdout.write(`  ✓ ${label}${detail ? ` — ${detail}` : ""}\n`);
    } catch (error) {
      this.results.push({ ok: false, label, detail: error?.message ?? String(error) });
      process.stdout.write(`  ✗ ${label} — ${error?.message ?? error}\n`);
    }
  }

  get failed() {
    return this.results.filter((r) => !r.ok);
  }
}

function expect(condition, message) {
  if (!condition) throw new Error(message);
}

async function runChecks(panelPort, mock, checker) {
  // 1. health + upstream probe
  await checker.check("/panel/health?checkUpstream=1", async () => {
    const res = await rawRequest(panelPort, { path: "/panel/health?checkUpstream=1" });
    expect(res.status === 200, `status ${res.status}`);
    const body = JSON.parse(res.body);
    expect(body.ok === true, "ok !== true");
    expect(body.service === "azurekiln-komodo-panel", `service ${body.service}`);
    expect(body.upstreamReachable === true, "upstreamReachable !== true");
    expect(body.coreVersion === "2.4.0", `coreVersion ${body.coreVersion}`);
    return `coreVersion=${body.coreVersion}`;
  });

  // 2. runtime config
  await checker.check("/panel/runtime-config", async () => {
    const res = await rawRequest(panelPort, { path: "/panel/runtime-config" });
    expect(res.status === 200, `status ${res.status}`);
    const body = JSON.parse(res.body);
    expect(body.defaultLocale === "zh-CN", `defaultLocale ${body.defaultLocale}`);
    expect(body.upstreamConfigured === true, "upstreamConfigured !== true");
    return `locale=${body.defaultLocale}`;
  });

  // 3. SPA fallback on / and /servers/123
  for (const route of ["/", "/servers/123"]) {
    await checker.check(`SPA fallback ${route}`, async () => {
      const res = await rawRequest(panelPort, { path: route });
      expect(res.status === 200, `status ${res.status}`);
      expect(res.headers["cache-control"] === "no-cache", `cache-control ${res.headers["cache-control"]}`);
      expect(/<html/i.test(res.body), "body is not HTML");
      return `cache-control=${res.headers["cache-control"]}`;
    });
  }

  // 4. SSO redirect + multi Set-Cookie
  await checker.check("/auth/oidc/login redirect + 2 Set-Cookie", async () => {
    const res = await rawRequest(panelPort, { path: "/auth/oidc/login" });
    expect(res.status === 302, `status ${res.status}`);
    expect(res.headers.location === "https://idp.example.com/authorize", `location ${res.headers.location}`);
    expect(res.setCookie.length === 2, `set-cookie count ${res.setCookie.length}`);
    expect(res.setCookie[0].startsWith("komodo_state="), `cookie0 ${res.setCookie[0]}`);
    expect(res.setCookie[1].startsWith("komodo_pkce="), `cookie1 ${res.setCookie[1]}`);
    return `${res.setCookie.length} cookies, location=idp`;
  });

  // 5. /read/GetCoreInfo through the proxy
  await checker.check("POST /read/GetCoreInfo -> { title: Komodo }", async () => {
    const res = await rawRequest(panelPort, {
      method: "POST",
      path: "/read/GetCoreInfo",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    expect(res.status === 200, `status ${res.status}`);
    const body = JSON.parse(res.body);
    expect(body.title === "Komodo", `title ${body.title}`);
    return `title=${body.title}`;
  });

  // 6. streaming /terminal/execute
  await checker.check("POST /terminal/execute streams chunked lines", async () => {
    const arrivals = [];
    const started = Date.now();
    const status = await new Promise((resolve, reject) => {
      const req = http.request(
        {
          host: "127.0.0.1",
          port: panelPort,
          path: "/terminal/execute",
          method: "POST",
          headers: { "content-type": "application/json" },
        },
        (res) => {
          res.on("data", (chunk) => {
            const text = chunk.toString("utf8");
            for (const marker of ["line-1", "line-2", "__KOMODO_EXIT_CODE:0"]) {
              if (text.includes(marker) && !arrivals.some((a) => a.marker === marker)) {
                arrivals.push({ marker, at: Date.now() - started });
              }
            }
          });
          res.on("end", () => resolve(res.statusCode));
        },
      );
      req.on("error", reject);
      req.end('{"target":{"type":"Server","params":{"server":"s1"}},"command":"echo"}');
    });
    expect(status === 200, `status ${status}`);
    expect(arrivals.length === 3, `saw ${arrivals.length}/3 markers`);
    const exit = arrivals.find((a) => a.marker === "__KOMODO_EXIT_CODE:0");
    expect(exit, "__KOMODO_EXIT_CODE:0 missing");
    return `${arrivals.length} lines, exit marker present`;
  });

  // 7. /ws/update
  await checker.check("WS /ws/update handshake + bidirectional echo", async () => {
    const ws = await rawWebSocket(panelPort, "/ws/update", {
      "X-API-SIGNATURE": "smoke-sig",
      Cookie: "komodo_session=smoke-cookie",
    });
    expect(/^HTTP\/1\.1 101 Switching Protocols/.test(ws.head), `bad handshake: ${ws.head.split("\r\n")[0]}`);
    expect(await ws.waitForFrame(0) === "LOGGED_IN", "no LOGGED_IN frame");
    ws.send("hello-update");
    expect(await ws.waitForFrame(1) === "ECHO:hello-update", "no echo frame");
    ws.close();
    const upgrade = mock.seen.upgrades.find((u) => (u.url ?? "").startsWith("/ws/update"));
    expect(upgrade, "upstream did not receive the upgrade");
    expect(upgrade.headers["x-api-signature"] === "smoke-sig", "signed header dropped");
    expect(upgrade.headers.cookie === "komodo_session=smoke-cookie", "cookie dropped");
    return "101 + LOGGED_IN + ECHO";
  });

  // 8. /ws/terminal with bracket query
  await checker.check("WS /ws/terminal?target[type]=Server… handshake + echo", async () => {
    const target = "/ws/terminal?target[type]=Server&target[params][server]=s1";
    const ws = await rawWebSocket(panelPort, target);
    expect(/^HTTP\/1\.1 101 Switching Protocols/.test(ws.head), `bad handshake: ${ws.head.split("\r\n")[0]}`);
    expect(await ws.waitForFrame(0) === "LOGGED_IN", "no LOGGED_IN frame");
    ws.send("keystrokes");
    expect(await ws.waitForFrame(1) === "ECHO:keystrokes", "no echo frame");
    ws.close();
    const upgrade = mock.seen.upgrades.find((u) => u.url === target);
    expect(upgrade, "upstream saw a different query string");
    return "query string preserved";
  });
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  const argv = process.argv.slice(2);
  const allowMockDist = argv.includes("--allow-mock-dist");
  const portFlagIndex = argv.indexOf("--port");
  const preferredPort = portFlagIndex === -1 ? DEFAULT_PORT : Number(argv[portFlagIndex + 1]);

  const checker = new Checker();
  let mock;
  let panel;
  let dist;
  let tempDist = null;

  process.stdout.write("\nAzureKiln Komodo Panel — 19204 smoke test\n");
  process.stdout.write("─".repeat(64) + "\n");

  try {
    mock = await startMockCore();
    process.stdout.write(`• mock Komodo Core upstream listening on 127.0.0.1:${mock.port}\n`);

    dist = await ensureDist({ allowMockDist });
    if (dist.temp) tempDist = dist.temp;
    process.stdout.write(`• static dir: ${dist.mock ? "temporary mock dist (web/dist absent)" : "web/dist"}\n`);

    panel = await startPanel({ upstream: mock.upstream, staticDir: dist.staticDir, preferredPort });
    process.stdout.write(
      `• panel listening on 127.0.0.1:${panel.port}${panel.fallback ? " (19204 busy → ephemeral fallback)" : ""}\n`,
    );

    if (preferredPort !== DEFAULT_PORT && !panel.fallback) {
      process.stdout.write(`• note: requested port ${preferredPort}, not the default 19204\n`);
    }

    process.stdout.write("─".repeat(64) + "\n");
    await runChecks(panel.port, mock, checker);
    process.stdout.write("─".repeat(64) + "\n");

    const failed = checker.failed;
    process.stdout.write(
      `${failed.length === 0 ? "✓" : "✗"} ${checker.results.length - failed.length}/${checker.results.length} checks passed\n\n`,
    );
    return failed.length === 0 ? 0 : 1;
  } finally {
    if (panel?.server) {
      await new Promise((resolve) => {
        panel.server.close(() => resolve());
        panel.server.closeIdleConnections?.();
        setTimeout(resolve, 1500).unref?.();
      });
    }
    if (mock) await mock.close().catch(() => {});
    if (tempDist) await fsp.rm(tempDist, { recursive: true, force: true }).catch(() => {});
  }
}

const isDirectExecution =
  typeof process.argv[1] === "string" &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  process.exitCode = await main();
}
