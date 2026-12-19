# Backend Development Guidelines

> Runtime proxy & static asset server for `azurekiln-komodo-panel` (Node.js 24, zero runtime npm dependencies, port `19204`).

---

## Pre-Development Checklist

Before writing or editing anything in `server/`:

1. Verify zero runtime npm dependencies (`server/` uses ONLY built-in `node:*` modules: `node:http`, `node:https`, `node:net`, `node:fs`, `node:path`, `node:url`, `node:tls`, `node:crypto`).
2. Never modify `E:\MyNewProjects\ServerProjects\komodo-main`. All Komodo Core integration happens strictly over HTTP/HTTPS and WebSocket against `KOMODO_UPSTREAM` (default `http://127.0.0.1:9120`).
3. Verify every proxied Komodo path preserves cookies, `Set-Cookie`, `Authorization`, `X-API-*`, `Location`, `X-Forwarded-For`, `X-Forwarded-Proto`, `X-Forwarded-Host`, streaming responses (`/terminal/execute`), and WebSocket upgrades (`/ws/*`).
4. Never buffer streaming responses or WebSocket frames in memory.

---

## Guidelines Index

| Guide | Description | Status |
|-------|-------------|--------|
| [Directory Structure](./directory-structure.md) | `server/` module layout and Docker runtime files | Complete |
| [Database Guidelines](./database-guidelines.md) | Stateless proxy architecture — zero local DB state | Complete |
| [Error Handling](./error-handling.md) | Upstream proxy error mapping, timeouts, safe JSON errors | Complete |
| [Quality Guidelines](./quality-guidelines.md) | Code standards, security rules, forbidden patterns | Complete |
| [Logging Guidelines](./logging-guidelines.md) | Structured stdout logging, secret redaction rules | Complete |

---

## Quality Check

- [ ] `node --test test/server/*.test.mjs` passes with mock HTTP + WS upstream.
- [ ] All Komodo backend prefixes (`/auth`, `/read`, `/write`, `/execute`, `/user`, `/terminal`, `/ws`, `/listener`, `/supporter`, `/version`, `/docs`, `/openapi.json`, `/client`) proxy transparently.
- [ ] `GET /panel/health` returns `200 { ok: true, ... }` without hitting upstream unless `?checkUpstream=1`.
- [ ] SPA fallback serves `web/dist/index.html` with `Cache-Control: no-cache` for unknown non-API GET routes only (never swallows `/read`, `/write`, `/execute`, `/auth`, `/ws`, `/user`, `/terminal`, `/listener`).
- [ ] Path traversal blocked on static asset serving.
- [ ] Zero secrets/tokens/cookies logged.
