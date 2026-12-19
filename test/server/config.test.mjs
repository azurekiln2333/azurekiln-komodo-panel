import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";

import {
  loadConfig,
  normalizeUpstream,
  parseBoolean,
  ConfigError,
  DEFAULTS,
  REPO_ROOT,
} from "../../server/config.js";

test("defaults: 0.0.0.0:19204 -> 127.0.0.1:9120", () => {
  const config = loadConfig({});
  assert.equal(config.host, "0.0.0.0");
  assert.equal(config.port, 19204);
  assert.equal(config.upstream, "http://127.0.0.1:9120");
  assert.equal(config.upstreamProtocol, "http:");
  assert.equal(config.upstreamHostname, "127.0.0.1");
  assert.equal(config.upstreamPort, 9120);
  assert.equal(config.preserveHost, true);
  assert.equal(config.upstreamInsecureTls, false);
  assert.equal(config.requestTimeoutMs, 120000);
  assert.equal(config.defaultLocale, "zh-CN");
  assert.equal(config.logLevel, "info");
  assert.deepEqual([...config.allowedHosts], []);
  assert.equal(config.staticDir, path.join(REPO_ROOT, "web", "dist"));
});

test("PORT override is parsed and validated", () => {
  assert.equal(loadConfig({ PORT: "8080" }).port, 8080);
  assert.equal(loadConfig({}, { overrides: { port: 0 } }).port, 0);
  assert.throws(() => loadConfig({ PORT: "abc" }), ConfigError);
  assert.throws(() => loadConfig({ PORT: "70000" }), ConfigError);
  assert.throws(() => loadConfig({}, { overrides: { port: -1 } }), ConfigError);
});

test("upstream URL is validated, normalized and credential-free", () => {
  assert.equal(loadConfig({ KOMODO_UPSTREAM: "http://komodo-core:9120/" }).upstream, "http://komodo-core:9120");
  assert.equal(
    loadConfig({ KOMODO_UPSTREAM: "https://komodo.example.com/komodo/" }).upstream,
    "https://komodo.example.com/komodo",
  );

  assert.throws(() => loadConfig({ KOMODO_UPSTREAM: "ftp://127.0.0.1:9120" }), ConfigError);
  assert.throws(() => loadConfig({ KOMODO_UPSTREAM: "not a url" }), ConfigError);
  assert.throws(() => loadConfig({ KOMODO_UPSTREAM: "" }), ConfigError);
  assert.throws(
    () => loadConfig({ KOMODO_UPSTREAM: "http://user:pass@127.0.0.1:9120" }),
    (error) => error instanceof ConfigError && /credentials/.test(error.message),
  );
  assert.throws(
    () => loadConfig({ KOMODO_UPSTREAM: "http://user@127.0.0.1:9120" }),
    ConfigError,
  );
});

test("normalizeUpstream derives host, port and base path", () => {
  const httpUpstream = normalizeUpstream("http://127.0.0.1:9120");
  assert.equal(httpUpstream.upstreamHost, "127.0.0.1:9120");
  assert.equal(httpUpstream.upstreamPort, 9120);
  assert.equal(httpUpstream.upstreamBasePath, "");

  const httpsUpstream = normalizeUpstream("https://komodo.example.com");
  assert.equal(httpsUpstream.upstreamPort, 443);
  assert.equal(httpsUpstream.upstreamHost, "komodo.example.com");

  const plain = normalizeUpstream("http://example.com");
  assert.equal(plain.upstreamPort, 80);
});

test("KOMODO_PRESERVE_HOST toggles Host forwarding", () => {
  assert.equal(loadConfig({ KOMODO_PRESERVE_HOST: "false" }).preserveHost, false);
  assert.equal(loadConfig({ KOMODO_PRESERVE_HOST: "0" }).preserveHost, false);
  assert.equal(loadConfig({ KOMODO_PRESERVE_HOST: "true" }).preserveHost, true);
  assert.equal(loadConfig({}).preserveHost, DEFAULTS.preserveHost);
});

test("KOMODO_UPSTREAM_INSECURE_TLS requires the literal true", () => {
  assert.equal(loadConfig({ KOMODO_UPSTREAM_INSECURE_TLS: "true" }).upstreamInsecureTls, true);
  assert.equal(loadConfig({ KOMODO_UPSTREAM_INSECURE_TLS: "1" }).upstreamInsecureTls, false);
  assert.equal(loadConfig({ KOMODO_UPSTREAM_INSECURE_TLS: "TRUE" }).upstreamInsecureTls, false);
  assert.equal(loadConfig({}).upstreamInsecureTls, false);
});

test("ALLOWED_HOSTS is a lowercased comma separated allowlist", () => {
  const config = loadConfig({ ALLOWED_HOSTS: " Panel.Example.com , localhost:19204 " });
  assert.deepEqual([...config.allowedHosts], ["panel.example.com", "localhost:19204"]);
  assert.deepEqual([...loadConfig({}).allowedHosts], []);
});

test("STATIC_DIR resolves relative to the repo root", () => {
  assert.equal(loadConfig({ STATIC_DIR: "web/dist" }).staticDir, path.join(REPO_ROOT, "web", "dist"));
  const absolute = path.join(REPO_ROOT, "custom-dist");
  assert.equal(loadConfig({ STATIC_DIR: absolute }).staticDir, absolute);
});

test("REQUEST_TIMEOUT_MS accepts 0 and rejects garbage", () => {
  assert.equal(loadConfig({ REQUEST_TIMEOUT_MS: "0" }).requestTimeoutMs, 0);
  assert.equal(loadConfig({ REQUEST_TIMEOUT_MS: "5000" }).requestTimeoutMs, 5000);
  assert.throws(() => loadConfig({ REQUEST_TIMEOUT_MS: "-1" }), ConfigError);
  assert.throws(() => loadConfig({ REQUEST_TIMEOUT_MS: "soon" }), ConfigError);
});

test("DEFAULT_LOCALE and LOG_LEVEL fall back safely", () => {
  assert.equal(loadConfig({ DEFAULT_LOCALE: "en" }).defaultLocale, "en");
  assert.equal(loadConfig({}).defaultLocale, "zh-CN");
  assert.equal(loadConfig({ LOG_LEVEL: "debug" }).logLevel, "debug");
  const noisy = loadConfig({ LOG_LEVEL: "verbose" });
  assert.equal(noisy.logLevel, "info");
  assert.equal(noisy.warnings.length, 1);
});

test("config object is frozen and overrides win over env", () => {
  const config = loadConfig({ PORT: "1111" }, { overrides: { port: 2222, host: "127.0.0.1" } });
  assert.equal(config.port, 2222);
  assert.equal(config.host, "127.0.0.1");
  assert.ok(Object.isFrozen(config));
  assert.ok(Object.isFrozen(config.allowedHosts));
});

test("parseBoolean handles the documented spellings", () => {
  for (const value of ["1", "true", "yes", "on", "TRUE"]) assert.equal(parseBoolean(value), true);
  for (const value of ["0", "false", "no", "off", ""]) assert.equal(parseBoolean(value), false);
  assert.equal(parseBoolean(undefined, true), true);
  assert.equal(parseBoolean("nonsense", true), true);
});
