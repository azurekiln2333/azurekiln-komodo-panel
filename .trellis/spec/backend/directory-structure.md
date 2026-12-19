# Backend Directory Structure & Slim Docker Runtime

## Module Layout

```
server/
├── index.js          # Entry point: creates HTTP server on HOST:PORT (default 0.0.0.0:19204), graceful SIGINT/SIGTERM shutdown
├── config.js         # Parses & validates env vars (HOST, PORT, KOMODO_UPSTREAM, STATIC_DIR, ALLOWED_HOSTS, REQUEST_TIMEOUT_MS, DEFAULT_LOCALE)
├── proxy.js          # Transparent HTTP/HTTPS reverse proxy + unbuffered streaming + raw WebSocket TCP/TLS upgrade tunnel to KOMODO_UPSTREAM
├── static.js         # Hardened static file server for web/dist with MIME map, immutable asset caching, no-cache index.html SPA fallback
├── routes.js         # Panel-owned endpoints (/panel/health, /panel/runtime-config) and prefix routing classifier
└── logger.js         # Lightweight structured logger with credential header redaction

test/
└── server/
    ├── proxy.test.mjs    # HTTP, streaming, cookie/SSO redirect, header forwarding, WebSocket upgrade & bidirectional frame tests
    ├── static.test.mjs   # SPA fallback, cache headers, path traversal rejection, Content-Type tests
    └── config.test.mjs   # Env validation, default port 19204, upstream URL normalization tests
```

## Slim Runtime Docker Image (Aligned with `azurekiln-gateway-checkin` commit `90a8f1e`)

- **Build stage**: `FROM node:24.22.3-alpine3.23 AS build` -> `npm ci --no-audit --no-fund` + `npm run build`.
- **Runtime stage**:
  ```dockerfile
  FROM alpine:3.23
  RUN apk add --no-cache nodejs \
      && addgroup -g 1000 node \
      && adduser -u 1000 -G node -s /bin/sh -D node
  ```
  - Zero npm / yarn / corepack / C++ headers / node_modules in runtime image!
  - Uses Alpine's dynamically linked `nodejs` + `ca-certificates` (~28 MB compressed / ~105 MB unpacked instead of ~233 MB!).
  - Non-root `node` user (UID/GID 1000), exposes `19204`, `HEALTHCHECK` probes `http://127.0.0.1:19204/panel/health`.
  - Avoid exotic ICU locales (`en-CA`, etc.) in server code so full ICU data is never needed!

## Route Ownership Split

| Path Prefix | Handler |
|---|---|
| `/panel/health`, `/panel/runtime-config` | Panel server (`server/routes.js`) |
| `/auth`, `/read`, `/write`, `/execute`, `/user`, `/terminal`, `/ws`, `/listener`, `/supporter`, `/version`, `/docs`, `/openapi.json`, `/client` | Transparently proxied to `KOMODO_UPSTREAM` |
| Static files under `web/dist/` | Static file server (`server/static.js`) |
| All other `GET`/`HEAD` paths | SPA fallback -> `web/dist/index.html` |
