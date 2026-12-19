# Technical Design: AzureKiln Komodo Panel v1 (Node + Vue 3 + Slim Alpine 3.23)

## 1. Deployment, Slim Docker Image & Proxy Topology (Zero Changes to `komodo-main`)

- **Build Stage**: `node:24.22.3-alpine3.23` compiles Vue 3 + TypeScript SPA into `web/dist/`.
- **Slim Runtime Stage** (aligned with `azurekiln-gateway-checkin` commit `90a8f1e`):
  - `FROM alpine:3.23` + `apk add --no-cache nodejs` + UID/GID 1000 `node` user.
  - Zero npm/yarn/corepack/node-gyp headers/ICU bloat/runtime `node_modules` (~28 MB compressed / ~105 MB unpacked).
  - Listens on `PORT=19204`, exposes `19204`, `HEALTHCHECK` against `/panel/health`.
- **Transparent Reverse Proxy (`server/`)**:
  - Proxies ALL Komodo Core prefixes (`/auth`, `/read`, `/write`, `/execute`, `/user`, `/terminal`, `/ws`, `/listener`, `/supporter`, `/version`, `/docs`, `/openapi.json`, `/client`) verbatim to `KOMODO_UPSTREAM` (default `http://127.0.0.1:9120`, supporting `http://host.docker.internal:9120`, `http://127.0.0.1:9120` in host mode, and `http://komodo-core:9120` in shared Docker network).
  - Preserves cookies, multi-value `Set-Cookie`, `Location`, `Authorization`, `X-API-*`, `X-Forwarded-*`, streaming `/terminal/execute`, and raw bidirectional TCP/TLS WebSocket tunnels (`/ws/update`, `/ws/terminal`, `/ws/periphery`).
  - User only reverse-proxies port **`19204`** externally; Komodo SSO (OIDC/GitHub/Google/Custom), Passkeys, 2FA, Webhooks, and WebSockets all work natively with ZERO modifications to `komodo-main`.

## 2. Frontend Architecture (Aligned with `azurekiln-gateway-checkin`: Vue 3 + TypeScript + Vite)

- **Framework**: Vue 3 (`<script setup lang="ts">`) + Vue Router 4 + TypeScript + Vite 8. Zero React, zero Mantine, zero `mogh_ui`, zero bloated chart libraries!
- **Vendored Komodo Client (`web/src/api/komodo-client/`)**: Self-contained copy of `komodo-main/client/core/ts/src/` (`types.ts`, `responses.ts`, `terminal.ts`, `lib.ts`) covering all **347 Core RPCs + 10 Terminal methods** + `mogh_auth_client@12.1.0` + `mogh_supporter@7.0.0`.
- **Reactive Query & WebSocket Engine (`web/src/lib/`)**:
  - Lightweight zero-dependency Vue 3 reactive query cache (`query.ts`) + rate-limit-safe `useUser`/`useRead`/`useWrite`/`useExecute`/`usePermissions`/`useLocalDraft` (`hooks.ts`) + coalesced `/ws/update` invalidation & sleep/online watchdog (`socket.ts`).
- **AzureKiln Visual Language & Transitions (`web/src/styles/` + `web/src/ui/`)**:
  - Exact `azurekiln-gateway-checkin` palette, typography, rounded `16px` main workspace frame, split Login page, light/dark/system themes.
  - Neutral `.boot-screen` before first auth resolution (zero console/login flash!).
  - Smooth transitions (`220ms`/`240ms cubic-bezier(0.22, 1, 0.36, 1)` sidebar collapse/expand, mobile drawer slide, overlay fade, Vue `<Transition>` modals, tabs, dropdowns, route views, toast stack; respects `prefers-reduced-motion`).
  - Lightweight interactive SVG charts (`PieDonutChart.vue`, `LineChart.vue`) powering ALL original Komodo Dashboard summary views & Global/Server Stats views!
  - Lazy-loaded Monaco Editor & `@xterm/xterm` (binary `0x01`/`0xff` framing).
- **Tri-Lingual i18n (`web/src/i18n/`)**: `zh-CN` (default), `zh-TW`, `en` with compile-time key parity (`satisfies Record<TranslationKey, string>`).

## 3. 8-Pi Dual-Tab Parallel Worktree Ownership (Herdr `wAN:t1` + `wAN:t2`)

- **Tab 1 (`wAN:t1`)**: `Pi-1` (`wAN:p7`), `Pi-2` (`wAN:p8`), `Pi-3` (`wAN:p9`), `Pi-4` (`wAN:pA`)
- **Tab 2 (`wAN:t2`)**: `Pi-5`, `Pi-6`, `Pi-7`, `Pi-8`
- **8 Isolated Worktrees**: `E:\MyNewProjects\Temp\azurekiln-komodo-panel-pi{1..8}-20261219` (branches `wave/pi1`..`wave/pi8`).

| Wave | Parallel Workers | Disjoint File Slices |
|---|---|---|
| **Wave 1 (Foundations — 4 Pis)** | Pi-1: Server + Slim Alpine 3.23 Docker<br>Pi-2: Vue 3 Scaffold + Komodo Client + Query/Hooks/WS/Lib<br>Pi-3: AzureKiln CSS + Transitions + Vue 3 UI Kit + SVG Charts + Shell + Common/Config Widgets<br>Pi-4: Tri-Lingual i18n + Split Login/SSO/2FA/Passkey + BootScreen + Profile + LoginProviders/TrustedIssuers | Strictly disjoint directories; zero overlap |
| **Wave 2 (All 42+ Routes & 11 Resources — 8 Pis in ONE Wave!)** | Pi-1: Dashboard (all views/charts) + Global Stats<br>Pi-2: Server Resource + Global Containers + Docker Detail Pages<br>Pi-3: Terminals (`xterm.js`) + Shared Resource Engine + Generic Resource/Resources Pages<br>Pi-4: Stack Resource + StackService Page<br>Pi-5: Deployment Resource + Swarm Resource & All 6 Swarm Sub-pages<br>Pi-6: Build + Repo + Procedure + Action Resources<br>Pi-7: ResourceSync + Schedules + Builder + Alerter Resources<br>Pi-8: Settings (9 Tabs + CoreInfo/Maintenance) + Users/Groups/Permissions + Alerts + Updates | Strictly disjoint folders across 8 worktrees! |
| **Wave 3 (Wiring, Audits & Verification — 4 Pis)** | Pi-1: `main.ts`, `App.vue`, `router.ts`, `resources/index.ts`, `monaco.ts` + 347-API audit<br>Pi-2: Tri-lingual i18n parity audit & visual/transition polish<br>Pi-3: `vue-tsc` + unit/integration test suite (`npm test`)<br>Pi-4: Production `vite build` + Live 19204 Proxy/WS/SSO smoke test + Slim Alpine Dockerfile check | Disjoint audit & integration tracks |
