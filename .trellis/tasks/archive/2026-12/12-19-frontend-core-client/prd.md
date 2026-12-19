# Child PRD: Frontend Client, Hooks, WebSocket & Core Utilities

## Scope & Owned Files

- `package.json`, `vite.config.ts`, `tsconfig.json`, `tsconfig.node.json`, `.gitignore`
- `web/index.html`, `web/public/favicon.svg`
- `web/src/api/komodo-client/*` (vendored from `E:\MyNewProjects\ServerProjects\komodo-main\client\core\ts\src\`)
- `web/src/lib/*` (hooks, socket, socket-batching, theme, auth-state, targets, config-access, docker-image, docker-selection, stats, stat-charts, swarm-nodes, swarm-tasks, procedure, sync, log-html, formatting, webhook, utils)
- `test/frontend/lib.test.mjs`

## Requirements

1. Self-contained `package.json` (React 19, React DOM 19, React Router 7, TanStack Query 5, TanStack Table 8/9, Lucide React, Recharts, Monaco Editor + `@monaco-editor/react` + `monaco-yaml`, `@xterm/xterm` + `@xterm/addon-fit`, `ansi-to-html`, `sanitize-html`, `mogh_auth_client@12.1.0`, `mogh_supporter@7.0.0`, Vite 8, TypeScript 5.8+). NO `@mantine/*`, NO `mogh_ui`.
2. `vite.config.ts` with `root: "web"`, `@` alias -> `web/src`, dev server proxy forwarding all Komodo backend prefixes + `/ws` to `http://127.0.0.1:19204` (or `VITE_KOMODO_UPSTREAM` default `http://127.0.0.1:9120`), output to `web/dist`.
3. Vendor ALL 4 files (`types.ts`, `responses.ts`, `terminal.ts`, `lib.ts`) from `komodo-main/client/core/ts/src/` into `web/src/api/komodo-client/` so all **347 Core RPCs + 10 Terminal methods** are 100% type-safe with zero external repo coupling.
4. Implement full rate-limit-safe React Query hooks (`useUser`, `useJwt`, `useIsAuthenticated`, `useRead`, `useWrite`, `useExecute`, `useInvalidate`, `useInvalidateActionStateAfter`, `usePermissions`, `useLocalDraft`, `useDebouncedTermSearch`, `useTagsFilter`, `waitForUpdate`, `resyncAfterWrite`, `useSecretMutation`).
5. Implement `WebsocketProvider` matching `komodo-main/ui/src/lib/socket.tsx` (coalesced invalidation, full invalidation table for all 11 resources + Docker + Swarm + Alerts + Updates + Schedules + Variables, reconnect & tab-sleep resume watchdog).
6. Port all pure utilities (`config-access`, `docker-image`, `docker-selection`, `stats`, `stat-charts`, `swarm-nodes`, `swarm-tasks`, `procedure`, `sync`, `log-html` with `sanitize-html`, `formatting`, `webhook`, `targets`, `utils`) + unit tests.

## Acceptance Criteria

- [ ] `web/src/api/komodo-client/` covers 146 Read + 119 Write + 82 Execute + 10 Terminal methods cleanly.
- [ ] `node --test test/frontend/lib.test.mjs` passes.
- [ ] Zero imports from `@mantine/*` or `mogh_ui`.
