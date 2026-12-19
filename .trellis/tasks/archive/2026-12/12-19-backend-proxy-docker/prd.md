# Child PRD: Backend Proxy Server & Docker Packaging (19204 -> 9120)

## Scope & Owned Files

- `server/index.js`, `server/config.js`, `server/proxy.js`, `server/static.js`, `server/routes.js`, `server/logger.js`
- `test/server/config.test.mjs`, `test/server/static.test.mjs`, `test/server/proxy.test.mjs`
- `Dockerfile`, `docker-compose.yml`, `docker-compose.build.yml`, `.dockerignore`, `.env.example`, `README.md`

## Requirements

1. Zero runtime npm dependencies (`node:*` built-in modules only).
2. Listen on `HOST` (default `0.0.0.0`) and `PORT` (default `19204`).
3. Proxy ALL Komodo Core backend prefixes verbatim to `KOMODO_UPSTREAM` (default `http://127.0.0.1:9120`):
   - `/auth`, `/read`, `/write`, `/execute`, `/user`, `/terminal`, `/ws`, `/listener`, `/supporter`, `/version`, `/docs`, `/openapi.json`, `/client`
4. Preserve all cookies, multi-value `Set-Cookie`, `Authorization`, `X-API-*`, `Location`, `X-Forwarded-For`, `X-Forwarded-Proto`, `X-Forwarded-Host`, and `Host` (`KOMODO_PRESERVE_HOST=true` default) so Komodo Core SSO (OIDC/GitHub/Google/Custom) and Passkeys work natively with ZERO modifications to `komodo-main`.
5. Unbuffered streaming for `POST /terminal/execute` and large logs/exports.
6. Raw bidirectional TCP/TLS WebSocket upgrade tunnel for `/ws/update`, `/ws/terminal` (preserving full query strings & signed upgrade headers), and `/ws/periphery`.
7. Panel endpoints: `GET /panel/health` (optional `?checkUpstream=1`), `GET /panel/runtime-config`.
8. Hardened static file serving from `web/dist` with immutable `/assets/*` caching, `no-cache` SPA fallback for `index.html`, and strict path traversal rejection.
9. Multi-stage `Dockerfile` (`node:24-alpine`, non-root `node` user, `EXPOSE 19204`, `HEALTHCHECK`) and `docker-compose.yml` mapping `127.0.0.1:19204:19204` with `host.docker.internal:host-gateway` + documented examples for `localhost:9120` (host mode) and shared Docker network (`http://komodo-core:9120`).

## Acceptance Criteria

- [ ] `node --test test/server/*.test.mjs` passes 100%.
- [ ] Zero secrets/cookies/tokens logged.
- [ ] `server/` imports zero third-party npm packages.
