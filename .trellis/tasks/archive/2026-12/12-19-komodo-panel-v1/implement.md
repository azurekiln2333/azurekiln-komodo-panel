# Implementation Plan: AzureKiln Komodo Panel v1 (Node + Vue 3 + Slim Alpine 3.23, 8-Pi Dual-Tab)

## Execution Rules
- **Coordinator (`wAN:p6`)**: Never writes application code; orchestrates Trellis, worktrees, dual-tab Herdr Pi teams (`wAN:t1` + `wAN:t2`), merges, and verification gates with low-frequency reactive waits.
- **All Pis**: Uniformly `newapi/deepseek-v4.1-flash-1214`, thinking `max`, working strictly inside `E:\MyNewProjects\Temp\azurekiln-komodo-panel-pi{1..8}-20261219`.

## Ordered Waves
- [x] **Step 0**: Align Trellis specs & task plans to **Node + Vue 3 + TypeScript + Slim Alpine 3.23 + Smooth UI Transitions + Full Dashboard Views**.
- [ ] **Step 1 — Wave 1 (4 Pis on `wAN:t1`)**: Server/Docker (Pi-1), Vue 3 Core/Client/Query/WS/Lib (Pi-2), AzureKiln CSS/Transitions/UI Kit/Charts/Shell (Pi-3), Tri-Lingual i18n + Auth/SSO/2FA/Passkey/Profile/Login-Admin (Pi-4).
- [ ] **Step 2 — Wave 1 Integration Gate**: Review diffs, merge `wave/pi1..4` -> `main`, run `npm install`, `node --test test/server/*.test.mjs`, fast-forward all 8 worktrees onto `main`.
- [ ] **Step 3 — Wave 2 (8 Pis across `wAN:t1` + `wAN:t2` simultaneously!)**: Complete ALL 42+ routes, ALL 11 resource types, ALL Dashboard views & SVG charts, Docker, Swarm, Terminals, Settings, Users/Permissions, Alerts, and Updates in ONE single parallel wave!
- [ ] **Step 4 — Wave 2 Integration Gate**: Review & merge `wave/pi1..8` -> `main`, fast-forward worktrees onto `main`.
- [ ] **Step 5 — Wave 3 (4 Pis)**: Wire `main.ts`/`App.vue`/`router.ts`/`resources/index.ts`/`monaco.ts`, pass 347-API parity audit, pass tri-lingual i18n parity audit, pass `vue-tsc --noEmit` + `vite build` + `npm test` + live port 19204 proxy/SSO/WS smoke test + slim Alpine Dockerfile audit.
- [ ] **Step 6 — Final Gate & Cleanup**: Merge Wave 3 -> `main`, verify clean git status & zero modifications to `komodo-main`, move temporary worktrees & briefs to `E:\MyNewProjects\Temp\ARecyclerBin\` via `git worktree move`, archive Trellis tasks & record journal.
