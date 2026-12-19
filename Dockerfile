# syntax=docker/dockerfile:1

# ---- build the Vue 3 + Vite front end ----------------------------------------
# The build stage is the only place npm dependencies exist: the runtime image
# ships `server/` + `web/dist/` and needs zero `node_modules`.
FROM node:24.22.3-alpine3.23 AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY vite.config.* tsconfig*.json ./
COPY web ./web
RUN npm run build

# ---- runtime: zero npm dependencies, official dynamic-linked Node 24 LTS ----
# Alpine's `nodejs` package ships npm-less (no npm/yarn/corepack or node-gyp headers),
# and its `ca-certificates` dependency keeps upstream HTTPS verification.
# Alpine does NOT create a `node` user, so we add UID/GID 1000 ourselves and keep
# the steps idempotent (grep on the passwd/group files, which busybox provides,
# rather than `getent` which lives in musl-utils).
# ~28 MB compressed / ~105 MB unpacked.
FROM alpine:3.23
RUN apk add --no-cache nodejs \
    && (grep -q '^node:' /etc/group || addgroup -g 1000 node) \
    && (grep -q '^node:' /etc/passwd || adduser -u 1000 -G node -s /bin/sh -D node)
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=19204 \
    KOMODO_UPSTREAM=http://host.docker.internal:9120 \
    KOMODO_PRESERVE_HOST=true \
    KOMODO_UPSTREAM_INSECURE_TLS=false \
    REQUEST_TIMEOUT_MS=120000 \
    LOG_LEVEL=info \
    TZ=Asia/Shanghai
WORKDIR /app
COPY package.json ./
COPY server ./server
COPY --from=build /app/web/dist ./web/dist
# Fail the build early if the SPA shell is missing.
RUN test -f /app/web/dist/index.html || (echo "web/dist/index.html missing" && exit 1)
USER node
EXPOSE 19204
# `/panel/health` never touches Komodo Core, so an unhealthy Core does not
# restart the panel. Any 2xx from the panel itself is enough.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "const endpoint = 'http://127.0.0.1:' + (process.env.PORT || 19204) + '/panel/health'; \
const probe = async () => { \
  const response = await fetch(endpoint, { redirect: 'manual' }); \
  if (response.status !== 200) return false; \
  const body = await response.json().catch(() => null); \
  return Boolean(body && body.ok); \
}; \
probe().then((healthy) => process.exit(healthy ? 0 : 1), () => process.exit(1))"
CMD ["node", "server/index.js"]
