# PRD: AzureKiln Komodo Panel v1

## Goal

Build a brand-new, decoupled, standalone Docker web management panel for **Komodo Core** (`E:\MyNewProjects\ServerProjects\komodo-main`, v2.4.0) in `E:\MyNewProjects\WebProjects\azurekiln-komodo-panel` that:

1. **Zero Modifications to `komodo-main`**: Runs as an independent Docker container listening on port **`19204`** and reverse-proxies all Komodo Core HTTP, streaming, SSO/OAuth, and WebSocket traffic to a configurable upstream (`KOMODO_UPSTREAM`, default `http://127.0.0.1:9120` — also supporting `http://host.docker.internal:9120` or `http://komodo-core:9120`). The user only reverse-proxies port `19204` publicly and no longer needs to expose/reverse-proxy port `9120`.
2. **Design System Aligned with `azurekiln-gateway-checkin`**: Matches the exact AzureKiln aesthetic (`E:\MyNewProjects\WebProjects\azurekiln-gateway-checkin`) across the Split Login page, Topbar (56px), Collapsible Sidebar (236px / 68px icon rail / mobile drawer), rounded `16px` Main Workspace frame, Azure blue `#0052cc` light theme & `#0d1016` dark theme (+ System/Light/Dark toggle), crisp cards, tables, modals, toasts, and tabular-nums metrics.
3. **Full Tri-Lingual Internationalization**: Native runtime switching between **Simplified Chinese (`zh-CN`, default)**, **Traditional Chinese (`zh-TW`)**, and **English (`en`)** on both Login and Management Console pages, with zero hardcoded untranslated strings.
4. **Complete Auth & SSO Parity**: Supports Komodo's full native authentication stack: Local login & signup, OIDC / GitHub / Google / Custom External Login Providers, OIDC auto-redirect (`?disableAutoLogin=true`), `?token=` exchange redemption, `?backto=` navigation restoration, 2FA TOTP enrollment/verification/recovery codes, Passkey WebAuthn, Re-authentication window, Multi-account switching, Profile security & API/Signing keys (with Post-Quantum ML-DSA-65 enrollment), and Super-Admin Login Providers & Trusted Issuers management.
5. **100% API & Feature Parity**: Covers ALL **347 Komodo Core RPCs** (146 Read + 119 Write + 82 Execute), ALL **10 Terminal/Exec methods**, ALL **WebSocket streams** (`/ws/update`, `/ws/terminal`), ALL **11 Resource Types** (`Server`, `Swarm`, `Stack`, `Deployment`, `Build`, `Repo`, `Procedure`, `Action`, `ResourceSync`, `Builder`, `Alerter`), and ALL **42+ UI routes** from `komodo-main/ui`.

## Reference Matrix

Full machine-extracted inventory of all 347 RPCs, 10 terminal methods, Auth/WS endpoints, and 42 routes:
- `.trellis/tasks/12-19-komodo-panel-v1/research/full-api-feature-matrix.md`

## Child Deliverables

1. `12-19-backend-proxy-docker` — Node.js 24 zero-dependency static + HTTP/Streaming/WebSocket/SSO proxy server (`19204 -> 9120`), Dockerfile, docker-compose, `.env.example`, automated tests.
2. `12-19-frontend-core-client` — Vite + React 19 + TypeScript scaffold, vendored Komodo TS client, auth-safe hooks, coalesced WebSocket engine, and pure domain utilities.
3. `12-19-ui-kit-shell-design` — AzureKiln design tokens, UI primitives, AppShell/Topbar/Sidebar, OmniSearch (`Shift+S`), KeyboardShortcuts, and shared Komodo widgets.
4. `12-19-i18n-auth-sso-profile` — Tri-lingual i18n (`zh-CN`, `zh-TW`, `en`), AzureKiln split Login page, SSO/2FA/Passkey/Reauth flows, Profile security & keys, LoginProviders & TrustedIssuers admin pages.
5. `12-19-ops-workloads-pages` — Dashboard, Global Containers, Global Stats, Global & Dedicated xterm.js Terminals, Servers, Docker (Container/Image/Network/Volume), Stacks, Stack Services, Deployments, and Swarm (Nodes/Stacks/Services/Tasks/Configs/Secrets).
6. `12-19-cicd-settings-alerts-pages` — Builds, Repos, Procedures, Actions, ResourceSyncs, Schedules, Settings (all 9 tabs + CoreInfo/Maintenance), Users & UserGroups & Permissions, Builders, Alerters, Alerts, and Updates.

## Cross-Child Acceptance Criteria

- [ ] `komodo-main` has ZERO modified files.
- [ ] `npx tsc --noEmit` exits 0.
- [ ] `npm run build` succeeds and generates `web/dist/`.
- [ ] `node --test test/server/*.test.mjs` and `node --test test/frontend/*.test.mjs` pass 100%.
- [ ] Automated API coverage audit confirms 100% of 347 Core RPCs + 10 Terminal methods + Auth/WS endpoints exist and are wired.
- [ ] Automated i18n audit confirms identical key sets across `zh-CN`, `zh-TW`, `en`.
- [ ] Live smoke test of `server/index.js` on port `19204` verifies `/panel/health`, SPA fallback, HTTP/JSON proxy, streaming proxy, Cookie/Location SSO redirect forwarding, and WebSocket `/ws/update` + `/ws/terminal` bidirectional tunneling against a mock `9120` upstream.
