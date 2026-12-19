# Backend Quality Guidelines

## Coding Standards

- Pure ESM (`"type": "module"` in `package.json`), Node.js `>= 22.12` (Docker runtime uses `node:24-alpine`).
- Zero third-party npm dependencies inside `server/` (runtime image copies ONLY `package.json`, `server/`, and `web/dist/` — zero `node_modules` in production container!).
- Clean separation of concerns: `createServer(config)` factory exported from `server/index.js` (or `server/app.js`) so tests can bind ephemeral ports (`port: 0`) without side effects.

## Proxy Protocol Correctness Rules

1. **Hop-by-Hop Headers**: Strip `connection`, `keep-alive`, `proxy-authenticate`, `proxy-authorization`, `te`, `trailer`, `transfer-encoding` on HTTP proxying (EXCEPT `upgrade` & `connection` during WebSocket upgrade!).
2. **Forwarding Headers**:
   - Append client remote IP to `X-Forwarded-For`.
   - Set `X-Real-IP` if absent.
   - Preserve or set `X-Forwarded-Proto` (`http`/`https`) and `X-Forwarded-Host` from original request `Host` header.
   - Pass original `Host` header OR allow `KOMODO_PRESERVE_HOST=true` (default `true` so Komodo Core's `host`/`extra_hosts` and OAuth callback host match seamlessly).
3. **Host Header Allowlist**: Support optional `ALLOWED_HOSTS` (comma-separated, same convention as `azurekiln-gateway-checkin`) to reject DNS rebinding if configured.
4. **Upstream TLS Verification**: NEVER disable TLS certificate verification (`rejectUnauthorized: false` is forbidden unless explicitly opted in via `KOMODO_UPSTREAM_INSECURE_TLS=true` with a startup warning).
5. **Streaming Support**: Pipe `req -> upstreamReq` and `upstreamRes -> res` directly without buffering so `/terminal/execute` streams output lines in real time and large TOML exports/logs work cleanly.
6. **WebSocket Tunnel**: On HTTP `upgrade` events for `/ws/*`, open a raw TCP/TLS connection to `KOMODO_UPSTREAM`, replay the exact HTTP upgrade request line + headers (including query string for `/ws/terminal?target[type]=...` and any signed upgrade headers `X-API-SIGNATURE`), and pipe raw sockets bidirectionally (`clientSocket.pipe(upstreamSocket)` + `upstreamSocket.pipe(clientSocket)`).

## Forbidden Patterns

- Do NOT hardcode `localhost:9120` without reading `KOMODO_UPSTREAM`.
- Do NOT swallow `uncaughtException` or leave sockets hanging on client abort (`req.on('close', ...)` must abort `upstreamReq`).
- Do NOT serve dotfiles or parent paths from `web/dist`.
- Strictly forbidden: NEVER invoke `rg.exe` (ripgrep) or multi-threaded/recursive disk scans across large trees (`Temp`, `node_modules`, whole repo); read specific known file paths directly to keep CPU low.
