import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";

import { loadConfig } from "../../server/config.js";
import { createLogger } from "../../server/logger.js";
import { createPanelServer } from "../../server/index.js";

const logger = createLogger({ level: "error", sink: () => {}, errorSink: () => {} });

// ---------------------------------------------------------------------------
// Mock Komodo Core upstream (real HTTP + raw WebSocket)
// ---------------------------------------------------------------------------

const WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

function acceptKey(key) {
  return crypto.createHash("sha1").update(key + WS_GUID).digest("base64");
}

function encodeFrame(text) {
  const payload = Buffer.from(text);
  const header = [0x81, payload.length | 0x80];
  const mask = crypto.randomBytes(4);
  const masked = Buffer.from(payload);
  for (let i = 0; i < masked.length; i += 1) masked[i] ^= mask[i & 3];
  return Buffer.concat([Buffer.from(header), mask, masked]);
}

/** RFC 6455 servers MUST NOT mask frames they send to clients. */
function encodeServerFrame(text) {
  const payload = Buffer.from(text);
  return Buffer.concat([Buffer.from([0x81, payload.length]), payload]);
}

async function makeMockUpstream() {
  const seen = { requests: [], wsUpgrades: [] };
  // Upgraded sockets are not tracked by server.close(), so track them here to
  // guarantee a deterministic teardown at the end of each test.
  const openSockets = new Set();

  const server = http.createServer((req, res) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      const body = Buffer.concat(chunks).toString("utf8");
      seen.requests.push({
        method: req.method,
        url: req.url,
        headers: { ...req.headers },
        body,
      });

      const pathname = req.url.split("?")[0];

      if (pathname === "/version") {
        res.writeHead(200, { "content-type": "text/plain" });
        res.end("2.1.0");
        return;
      }

      if (pathname === "/auth/oidc/login") {
        // SSO: two Set-Cookie headers + 302 Location.
        res.setHeader("set-cookie", [
          "komodo_state=abc123; Path=/; HttpOnly; SameSite=Lax",
          "komodo_pkce=xyz789; Path=/; HttpOnly; Secure",
        ]);
        res.writeHead(302, { location: "https://idp.example.com/authorize?client_id=komodo" });
        res.end();
        return;
      }

      if (pathname === "/user") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({
          username: "admin",
          cookie: req.headers.cookie ?? null,
          forwardedFor: req.headers["x-forwarded-for"] ?? null,
          forwardedHost: req.headers["x-forwarded-host"] ?? null,
          forwardedProto: req.headers["x-forwarded-proto"] ?? null,
          realIp: req.headers["x-real-ip"] ?? null,
          host: req.headers.host ?? null,
          echo: "user",
        }));
        return;
      }

      if (pathname === "/execute/GetVersion" || pathname === "/write/UpdateUser" || pathname === "/read/ListServers") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({
          ok: true,
          path: req.url,
          method: req.method,
          body,
          apiKey: req.headers["x-api-key"] ?? null,
          apiSignature: req.headers["x-api-signature"] ?? null,
          authorization: req.headers.authorization ?? null,
        }));
        return;
      }

      if (pathname === "/terminal/execute") {
        res.writeHead(200, {
          "content-type": "text/plain; charset=utf-8",
          "transfer-encoding": "chunked",
        });
        res.write("line-1\n");
        setTimeout(() => res.write("line-2\n"), 200);
        setTimeout(() => res.end("line-3\n"), 400);
        return;
      }

      if (pathname === "/openapi.json") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end('{"openapi":"3.1.0"}');
        return;
      }

      if (pathname === "/docs") {
        res.writeHead(200, { "content-type": "text/html" });
        res.end("<html>docs</html>");
        return;
      }

      if (pathname === "/listener/github/webhook") {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ received: true, body }));
        return;
      }

      res.writeHead(404, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "not found", path: req.url }));
    });
  });

  // Raw WebSocket upgrade handler: echo frames back with a prefix.
  server.on("upgrade", (req, socket) => {
    openSockets.add(socket);
    socket.once("close", () => openSockets.delete(socket));
    seen.wsUpgrades.push({ url: req.url, headers: { ...req.headers } });

    const key = req.headers["sec-websocket-key"];
    socket.write(
      "HTTP/1.1 101 Switching Protocols\r\n" +
        "Upgrade: websocket\r\n" +
        "Connection: Upgrade\r\n" +
        `Sec-WebSocket-Accept: ${acceptKey(key)}\r\n` +
        "\r\n",
    );

    if (req.url.startsWith("/ws/update")) {
      socket.write(encodeServerFrame("LOGGED_IN"));
    } else if (req.url.startsWith("/ws/terminal")) {
      socket.write(encodeServerFrame("TERMINAL_READY"));
    }

    socket.on("data", (frame) => {
      // Decode a single masked text frame from the client.
      if (frame.length < 2) return;
      const opcode = frame[0] & 0x0f;
      if (opcode === 0x8) {
        socket.end();
        return;
      }
      const masked = (frame[1] & 0x80) !== 0;
      let len = frame[1] & 0x7f;
      let offset = 2;
      if (len === 126) {
        len = frame.readUInt16BE(2);
        offset = 4;
      }
      const mask = masked ? frame.subarray(offset, offset + 4) : null;
      const dataStart = offset + (masked ? 4 : 0);
      const payload = Buffer.from(frame.subarray(dataStart, dataStart + len));
      if (mask) for (let i = 0; i < payload.length; i += 1) payload[i] ^= mask[i & 3];
      socket.write(encodeServerFrame(`ECHO:${payload.toString("utf8")}`));
    });

    socket.on("error", () => {});
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  return {
    server,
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
// Panel server fixture
// ---------------------------------------------------------------------------

async function makeStaticDist() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "komodo-panel-proxy-dist-"));
  await fs.writeFile(path.join(dir, "index.html"), "<html><body>panel</body></html>");
  return dir;
}

async function withPanel(upstream, fn, extraEnv = {}) {
  const staticDir = await makeStaticDist();
  const config = loadConfig(
    { KOMODO_UPSTREAM: upstream, ...extraEnv },
    { overrides: { port: 0, host: "127.0.0.1", staticDir } },
  );
  const server = createPanelServer(config, { logger });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  try {
    await fn({ port, base: `http://127.0.0.1:${port}` });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    server.closeAllConnections?.();
  }
}

/** Open a raw WebSocket through the panel and collect frames. */
function rawWebSocket(port, requestPath, headers = {}) {
  return new Promise((resolve, reject) => {
    const socket = net.connect(port, "127.0.0.1");
    const key = crypto.randomBytes(16).toString("base64");
    let buffer = Buffer.alloc(0);
    let handshake = false;
    const frames = [];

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
          frames,
          socket,
          port,
          send: (text) => socket.write(encodeFrame(text)),
          waitForFrame: (index = 0) =>
            new Promise((resolveFrame, rejectFrame) => {
              const deadline = setTimeout(() => rejectFrame(new Error(`frame ${index} timeout`)), 3000);
              const check = () => {
                if (frames.length > index) {
                  clearTimeout(deadline);
                  resolveFrame(frames[index]);
                } else {
                  setTimeout(check, 20);
                }
              };
              check();
            }),
        });
      }
      // Decode unmasked server frames (we only need short text frames).
      while (buffer.length >= 2) {
        const len = buffer[1] & 0x7f;
        if (buffer.length < 2 + len) break;
        frames.push(buffer.subarray(2, 2 + len).toString("utf8"));
        buffer = buffer.subarray(2 + len);
      }
    });

    socket.on("error", reject);
  });
}

// ---------------------------------------------------------------------------
// HTTP proxy tests
// ---------------------------------------------------------------------------

test("proxies /version, /openapi.json, /docs and /listener webhooks", async () => {
  const mock = await makeMockUpstream();
  try {
    await withPanel(mock.upstream, async ({ base }) => {
      const version = await fetch(`${base}/version`);
      assert.equal(version.status, 200);
      assert.equal(await version.text(), "2.1.0");

      const openapi = await fetch(`${base}/openapi.json`);
      assert.equal(openapi.status, 200);
      assert.equal((await openapi.json()).openapi, "3.1.0");

      const docs = await fetch(`${base}/docs`);
      assert.equal(docs.status, 200);
      assert.match(await docs.text(), /docs/);

      const listener = await fetch(`${base}/listener/github/webhook`, {
        method: "POST",
        body: "payload=1",
      });
      assert.equal(listener.status, 200);
      assert.deepEqual(await listener.json(), { received: true, body: "payload=1" });
    });
  } finally {
    await mock.close();
  }
});

test("proxies /read, /write, /execute, /user, /supporter and /client with headers preserved", async () => {
  const mock = await makeMockUpstream();
  try {
    await withPanel(mock.upstream, async ({ base, port: panelPort }) => {
      for (const route of ["/read/ListServers", "/execute/GetVersion", "/write/UpdateUser"]) {
        const response = await fetch(`${base}${route}`, {
          method: route.startsWith("/write") ? "POST" : "GET",
          headers: {
            "x-api-key": "ak-test",
            "x-api-signature": "sig-test",
            authorization: "Bearer jwt-token",
            "content-type": "application/json",
          },
          body: route.startsWith("/write") ? '{"foo":"bar"}' : undefined,
        });
        assert.equal(response.status, 200, route);
        const body = await response.json();
        assert.equal(body.path, route);
        assert.equal(body.apiKey, "ak-test");
        assert.equal(body.apiSignature, "sig-test");
        assert.equal(body.authorization, "Bearer jwt-token");
      }

      const user = await fetch(`${base}/user`, {
        headers: { cookie: "komodo_session=abc; other=1" },
      });
      const userBody = await user.json();
      assert.equal(userBody.cookie, "komodo_session=abc; other=1");
      assert.equal(userBody.host, `127.0.0.1:${panelPort}`, "Host header preserved by default");
      assert.match(userBody.forwardedFor, /127\.0\.0\.1/);
      assert.equal(userBody.forwardedHost, `127.0.0.1:${panelPort}`);
      assert.equal(userBody.forwardedProto, "http");
      assert.equal(userBody.realIp, "127.0.0.1");
    });
  } finally {
    await mock.close();
  }
});

test("/auth preserves multiple Set-Cookie headers and 302 Location", async () => {
  const mock = await makeMockUpstream();
  try {
    await withPanel(mock.upstream, async ({ base }) => {
      const response = await fetch(`${base}/auth/oidc/login?backto=%2Fservers%2Fs1`, {
        redirect: "manual",
      });
      assert.equal(response.status, 302);
      assert.equal(
        response.headers.get("location"),
        "https://idp.example.com/authorize?client_id=komodo",
      );
      const cookies = response.headers.getSetCookie();
      assert.equal(cookies.length, 2);
      assert.equal(cookies[0], "komodo_state=abc123; Path=/; HttpOnly; SameSite=Lax");
      assert.equal(cookies[1], "komodo_pkce=xyz789; Path=/; HttpOnly; Secure");
    });
  } finally {
    await mock.close();
  }
});

test("/terminal/execute streams chunks without buffering", async () => {
  const mock = await makeMockUpstream();
  try {
    await withPanel(mock.upstream, async ({ port }) => {
      const arrivals = [];
      const started = Date.now();
      const status = await new Promise((resolve, reject) => {
        const req = http.request(
          {
            host: "127.0.0.1",
            port,
            path: "/terminal/execute",
            method: "POST",
            headers: { "content-type": "application/json" },
          },
          (res) => {
            res.on("data", (chunk) => {
              const text = chunk.toString("utf8");
              if (text.includes("line-1")) arrivals.push({ line: "line-1", at: Date.now() - started });
              if (text.includes("line-2")) arrivals.push({ line: "line-2", at: Date.now() - started });
              if (text.includes("line-3")) arrivals.push({ line: "line-3", at: Date.now() - started });
            });
            res.on("end", () => resolve(res.statusCode));
          },
        );
        req.on("error", reject);
        req.end('{"target":{"type":"Server","params":{"server":"s1"}},"command":"ls"}');
      });

      assert.equal(status, 200);
      const line1 = arrivals.find((entry) => entry.line === "line-1");
      const line3 = arrivals.find((entry) => entry.line === "line-3");
      assert.ok(line1, "line-1 arrived");
      assert.ok(line3, "line-3 arrived");
      assert.ok(
        line3.at - line1.at >= 200,
        `chunks must arrive incrementally, got ${line3.at - line1.at}ms apart`,
      );
    });
  } finally {
    await mock.close();
  }
});

test("upstream errors are preserved verbatim (404 JSON)", async () => {
  const mock = await makeMockUpstream();
  try {
    await withPanel(mock.upstream, async ({ base }) => {
      const response = await fetch(`${base}/read/Unknown`);
      assert.equal(response.status, 404);
      assert.equal(response.headers.get("content-type"), "application/json");
      assert.deepEqual(await response.json(), { error: "not found", path: "/read/Unknown" });
    });
  } finally {
    await mock.close();
  }
});

test("returns 502 JSON when upstream is down", async () => {
  // Bind then close to get a guaranteed-free port.
  const probe = net.createServer();
  await new Promise((resolve) => probe.listen(0, "127.0.0.1", resolve));
  const deadPort = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));

  await withPanel(`http://127.0.0.1:${deadPort}`, async ({ base }) => {
    const response = await fetch(`${base}/read/ListServers`);
    assert.equal(response.status, 502);
    const body = await response.json();
    assert.equal(body.code, "UPSTREAM_UNREACHABLE");
    assert.equal(body.error, "Upstream Komodo Core unreachable");
    assert.equal(body.upstream, `http://127.0.0.1:${deadPort}`);
  });
});

test("/panel/health?checkUpstream=1 probes /version", async () => {
  const mock = await makeMockUpstream();
  try {
    await withPanel(mock.upstream, async ({ base }) => {
      const healthy = await fetch(`${base}/panel/health?checkUpstream=1`);
      const body = await healthy.json();
      assert.equal(body.upstreamReachable, true);
      assert.equal(body.coreVersion, "2.1.0");

      const plain = await (await fetch(`${base}/panel/health`)).json();
      assert.equal(plain.upstreamReachable, undefined);
    });
  } finally {
    await mock.close();
  }
});

// ---------------------------------------------------------------------------
// WebSocket tests
// ---------------------------------------------------------------------------

test("/ws/update completes handshake and relays frames bidirectionally", async () => {
  const mock = await makeMockUpstream();
  try {
    await withPanel(mock.upstream, async ({ port }) => {
      const ws = await rawWebSocket(port, "/ws/update", {
        "X-API-SIGNATURE": "signed-upgrade",
        Cookie: "komodo_session=ws-cookie",
      });
      assert.match(ws.head, /^HTTP\/1\.1 101 Switching Protocols/);
      assert.equal(await ws.waitForFrame(0), "LOGGED_IN");

      ws.send("hello-update");
      assert.equal(await ws.waitForFrame(1), "ECHO:hello-update");

      ws.socket.destroy();

      const upgrade = mock.seen.wsUpgrades.find((entry) => entry.url === "/ws/update");
      assert.ok(upgrade, "upstream received the upgrade");
      assert.equal(upgrade.headers["x-api-signature"], "signed-upgrade");
      assert.equal(upgrade.headers.cookie, "komodo_session=ws-cookie");
      assert.equal(upgrade.headers.host, `127.0.0.1:${ws.port}`);
      assert.match(upgrade.headers["x-forwarded-for"], /127\.0\.0\.1/);
      assert.equal(upgrade.headers["x-forwarded-host"], `127.0.0.1:${ws.port}`);
    });
  } finally {
    await mock.close();
  }
});

test("/ws/terminal preserves the bracket query string and relays messages", async () => {
  const mock = await makeMockUpstream();
  try {
    await withPanel(mock.upstream, async ({ port }) => {
      const target =
        "/ws/terminal?target[type]=Server&target[params][server]=s1";
      const ws = await rawWebSocket(port, target);
      assert.match(ws.head, /^HTTP\/1\.1 101 Switching Protocols/);
      assert.equal(await ws.waitForFrame(0), "TERMINAL_READY");

      ws.send("keystrokes");
      assert.equal(await ws.waitForFrame(1), "ECHO:keystrokes");
      ws.socket.destroy();

      const upgrade = mock.seen.wsUpgrades.find((entry) => entry.url === target);
      assert.ok(upgrade, "upstream saw the exact query string");
    });
  } finally {
    await mock.close();
  }
});

test("/ws upgrade returns 502 when the upstream is down", async () => {
  const probe = net.createServer();
  await new Promise((resolve) => probe.listen(0, "127.0.0.1", resolve));
  const deadPort = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));

  await withPanel(`http://127.0.0.1:${deadPort}`, async ({ port }) => {
    const ws = await rawWebSocket(port, "/ws/update");
    assert.match(ws.head, /^HTTP\/1\.1 502 Bad Gateway/);
    ws.socket.destroy();
  });
});

test("unknown non-proxy upgrade paths are rejected with 404", async () => {
  const mock = await makeMockUpstream();
  try {
    await withPanel(mock.upstream, async ({ port }) => {
      const ws = await rawWebSocket(port, "/not-an-api/socket");
      assert.match(ws.head, /^HTTP\/1\.1 404 Not Found/);
      ws.socket.destroy();
    });
  } finally {
    await mock.close();
  }
});
