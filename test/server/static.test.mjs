import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import http from "node:http";

import { loadConfig } from "../../server/config.js";
import { createLogger } from "../../server/logger.js";
import { createPanelServer } from "../../server/index.js";
import { resolveStaticPath, StaticError, contentTypeFor } from "../../server/static.js";

const logger = createLogger({ level: "error", sink: () => {}, errorSink: () => {} });

async function makeDist({ withIndex = true } = {}) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "komodo-panel-dist-"));
  await fs.mkdir(path.join(dir, "assets"), { recursive: true });
  if (withIndex) {
    await fs.writeFile(
      path.join(dir, "index.html"),
      "<!doctype html><html><body><div id=\"root\"></div></body></html>",
    );
  }
  await fs.writeFile(path.join(dir, "assets", "app-abc123.js"), "console.log('panel');\n");
  await fs.writeFile(path.join(dir, "favicon.svg"), "<svg xmlns=\"http://www.w3.org/2000/svg\"/>");
  await fs.writeFile(path.join(dir, ".env"), "SECRET=leak\n");
  await fs.writeFile(path.join(dir, "notes.txt"), "hello\n");
  return dir;
}

async function withServer(staticDir, fn) {
  const config = loadConfig({}, { overrides: { port: 0, host: "127.0.0.1", staticDir } });
  const server = createPanelServer(config, { logger });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  try {
    await fn({ port, base: `http://127.0.0.1:${port}`, config });
  } finally {
    await new Promise((resolve) => server.close(resolve));
    server.closeAllConnections?.();
  }
}

function request(base, pathname, { method = "GET" } = {}) {
  return fetch(`${base}${pathname}`, { method, redirect: "manual" });
}

test("resolveStaticPath rejects traversal, dotfiles and NUL bytes", () => {
  const root = path.join(os.tmpdir(), "static-root");
  assert.throws(() => resolveStaticPath(root, "/../etc/passwd"), StaticError);
  assert.throws(() => resolveStaticPath(root, "/%2e%2e/%2e%2e/etc/passwd"), StaticError);
  assert.throws(() => resolveStaticPath(root, "/assets/../../secret"), StaticError);
  assert.throws(() => resolveStaticPath(root, "/.env"), StaticError);
  assert.throws(() => resolveStaticPath(root, "/.git/config"), StaticError);
  assert.throws(() => resolveStaticPath(root, "/assets/%00.js"), StaticError);
  assert.equal(resolveStaticPath(root, "/assets/app.js").absolute, path.resolve(root, "assets", "app.js"));
});

test("contentTypeFor maps the documented MIME types", () => {
  assert.equal(contentTypeFor("a.html"), "text/html; charset=utf-8");
  assert.equal(contentTypeFor("a.mjs"), "text/javascript; charset=utf-8");
  assert.equal(contentTypeFor("a.wasm"), "application/wasm");
  assert.equal(contentTypeFor("a.woff2"), "font/woff2");
  assert.equal(contentTypeFor("a.unknownext"), "application/octet-stream");
});

test("serves assets with immutable caching", async () => {
  const staticDir = await makeDist();
  await withServer(staticDir, async ({ base }) => {
    const response = await request(base, "/assets/app-abc123.js");
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "public, max-age=31536000, immutable");
    assert.equal(response.headers.get("content-type"), "text/javascript; charset=utf-8");
    assert.match(await response.text(), /console\.log/);
  });
});

test("index.html is served with no-cache", async () => {
  const staticDir = await makeDist();
  await withServer(staticDir, async ({ base }) => {
    const response = await request(base, "/");
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-cache");
    assert.equal(response.headers.get("content-type"), "text/html; charset=utf-8");
  });
});

test("SPA history fallback returns index.html for unknown routes", async () => {
  const staticDir = await makeDist();
  await withServer(staticDir, async ({ base }) => {
    for (const route of ["/login", "/servers/s1", "/stacks/abc/definition", "/deeply/nested/route?x=1"]) {
      const response = await request(base, route);
      assert.equal(response.status, 200, route);
      assert.equal(response.headers.get("cache-control"), "no-cache");
      assert.match(await response.text(), /<div id="root">/);
    }
  });
});

test("root level files are served with their real content type", async () => {
  const staticDir = await makeDist();
  await withServer(staticDir, async ({ base }) => {
    const svg = await request(base, "/favicon.svg");
    assert.equal(svg.status, 200);
    assert.equal(svg.headers.get("content-type"), "image/svg+xml");

    const txt = await request(base, "/notes.txt");
    assert.equal(txt.status, 200);
    assert.equal(await txt.text(), "hello\n");
  });
});

test("path traversal and dotfiles are rejected with 403", async () => {
  const staticDir = await makeDist();
  await withServer(staticDir, async ({ base }) => {
    // Use raw http.request so the client-side URL normalizer cannot rewrite
    // `/assets/../../etc/passwd` into `/etc/passwd` before it hits the server.
    const rawGet = (rawPath) =>
      new Promise((resolve, reject) => {
        const { hostname, port } = new URL(base);
        const req = http.request(
          { host: hostname, port: Number(port), path: rawPath, method: "GET" },
          (res) => {
            res.resume();
            res.on("end", () => resolve({ status: res.statusCode, headers: res.headers }));
          },
        );
        req.on("error", reject);
        req.end();
      });

    const traversal = await rawGet("/assets/../../etc/passwd");
    assert.equal(traversal.status, 403);

    const encodedTraversal = await rawGet("/%2e%2e%2f%2e%2e%2fetc%2fpasswd");
    assert.equal(encodedTraversal.status, 403);

    const dotfile = await request(base, "/.env");
    assert.equal(dotfile.status, 403);
    assert.equal(dotfile.headers.get("cache-control"), "no-store");

    const gitConfig = await request(base, "/.git/config");
    assert.equal(gitConfig.status, 403);
  });
});

test("missing dist returns 503 with an actionable message", async () => {
  const staticDir = await makeDist({ withIndex: false });
  await withServer(staticDir, async ({ base }) => {
    const response = await request(base, "/");
    assert.equal(response.status, 503);
    const body = await response.json();
    assert.equal(body.code, "SPA_SHELL_MISSING");
    assert.match(body.error, /npm run build/);
  });
});

test("non GET/HEAD static requests return 405", async () => {
  const staticDir = await makeDist();
  await withServer(staticDir, async ({ base }) => {
    const response = await request(base, "/notes.txt", { method: "POST" });
    assert.equal(response.status, 405);
    assert.equal(response.headers.get("allow"), "GET, HEAD");
  });
});

test("HEAD requests return headers without a body", async () => {
  const staticDir = await makeDist();
  await withServer(staticDir, async ({ base }) => {
    const response = await request(base, "/assets/app-abc123.js", { method: "HEAD" });
    assert.equal(response.status, 200);
    assert.equal(await response.text(), "");
  });
});

test("panel routes are never swallowed by the SPA fallback", async () => {
  const staticDir = await makeDist();
  await withServer(staticDir, async ({ base, config }) => {
    const health = await request(base, "/panel/health");
    assert.equal(health.status, 200);
    const body = await health.json();
    assert.equal(body.ok, true);
    assert.equal(body.service, "azurekiln-komodo-panel");
    assert.equal(body.port, config.port);

    const runtime = await request(base, "/panel/runtime-config");
    assert.equal(runtime.status, 200);
    assert.deepEqual(await runtime.json(), { defaultLocale: "zh-CN", upstreamConfigured: true });

    const unknown = await request(base, "/panel/nope");
    assert.equal(unknown.status, 404);
    assert.equal((await unknown.json()).code, "PANEL_ROUTE_NOT_FOUND");
  });
});

test("ALLOWED_HOSTS rejects unknown Host headers with 421", async () => {
  const staticDir = await makeDist();
  const config = loadConfig(
    { ALLOWED_HOSTS: "panel.example.com" },
    { overrides: { port: 0, host: "127.0.0.1", staticDir } },
  );
  const server = createPanelServer(config, { logger });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  const agent = new http.Agent({ keepAlive: false });
  try {
    const blocked = await new Promise((resolve, reject) => {
      const req = http.request(
        { host: "127.0.0.1", port, path: "/panel/health", agent, headers: { host: "evil.example.com" } },
        (res) => {
          let data = "";
          res.on("data", (chunk) => (data += chunk));
          res.on("end", () => resolve({ status: res.statusCode, body: data }));
        },
      );
      req.on("error", reject);
      req.end();
    });
    assert.equal(blocked.status, 421);
    assert.equal(JSON.parse(blocked.body).code, "HOST_NOT_ALLOWED");
  } finally {
    agent.destroy();
    await new Promise((resolve) => server.close(resolve));
  }
});
