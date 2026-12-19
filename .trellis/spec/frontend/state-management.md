# Frontend State Management Guidelines (Vue 3)

## State Layer Ownership

| State Category | Mechanism | Persistence |
|---|---|---|
| **Server & Resource Cache** (all 146 Read RPCs, User, CoreInfo, Stats, Logs, Docker, Swarm) | `web/src/lib/query.ts` Vue 3 reactive query cache | In-memory; cleared on user switch/sign-out |
| **Auth Tokens & Multi-Account Sessions** | `mogh_auth_client` (`LOGIN_TOKENS`) bridged to Vue `ref` | Cross-tab synced via `localStorage` |
| **Real-Time Update WebSocket** | `web/src/lib/socket.ts` reactive singleton | Ephemeral connection + reconnect counter |
| **Locale (`zh-CN` / `zh-TW` / `en`)** | `web/src/i18n/index.ts` reactive ref | `localStorage['azurekiln.komodo.locale']` (default `zh-CN`) |
| **Theme (`system` / `light` / `dark`)** | `web/src/lib/theme.ts` reactive ref | `localStorage['azurekiln.komodo.theme']` (default `system`) |
| **Global Filters & Preferences** (tags filter, sidebar collapsed, dashboard recents vs tables, server show-stats, stats granularity, settings tab, omni-search clear-on-close) | `useLocalStorage` Vue composables | `localStorage` (`azurekiln.komodo.*`) |
| **Unsaved Form / File Drafts** | `useLocalDraft` Vue composable | `localStorage` scoped by `currentUserId` |
| **Toast Notifications** | `web/src/lib/toast.ts` reactive queue | Ephemeral in-memory |
