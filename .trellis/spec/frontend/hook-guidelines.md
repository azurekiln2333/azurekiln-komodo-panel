# Frontend Composable & Data-Fetching Guidelines (Vue 3)

## Reactive Query & Komodo API Composables (`web/src/lib/query.ts` & `hooks.ts`)

1. **Lightweight Zero-Bloat Vue Query Engine (`web/src/lib/query.ts`)**:
   - Reactive `Map<string, QueryEntry>` using Vue `ref`/`shallowRef`/`reactive` (zero external runtime dependency overhead!).
   - Supports: `queryKey`, `queryFn`, `enabled` (`MaybeRefOrGetter<boolean>`), `refetchInterval`, `placeholderData` (keepPreviousData so pagination/sort never flashes), `retry` & `retryDelay`, `invalidateQueries(prefixKey)`, `setQueryData`, `refetchQueries`, and `clearAllQueries()` (invoked on user switch/sign-out).
   - Reference-counted active observers: polling intervals pause automatically when tab is hidden (`document.visibilityState`) and resume cleanly when visible.
2. **`useUser()` & Auth Rate-Limit Guard**:
   - Single root query `["GetUser"]` polling `GET /user` every `30_000ms` while `sendableJwt(jwt)` is true.
   - Latches refused JWTs via `MoghAuth.LOGIN_TOKENS.refuse(jwt)` on Core `401`/`403` (`isRefusedToken(e)`).
   - Retries transient failures (`502`/`503`/`504`, network, `429`) with exponential backoff (`2s -> 15s` + jitter) while showing `WaitingForCore` without logging the user out.
3. **`useRead(type, params, options?)`**:
   - Accepts plain objects OR reactive getters/refs (`() => ({ stack: id.value })`) so route param changes refetch seamlessly!
   - Strictly typed against `Types.ReadRequest` and `ReadResponses[type]`.
   - Always gated by `useIsAuthenticated()` + doubted-token protection.
4. **`useWrite(type, options?)` & `useExecute(type, options?)`**:
   - Secret-safe mutations (never retain request params or response payloads containing secrets after settle).
   - `useWrite` auto-runs `resyncAfterWrite` (invalidates list/summary/detail reads immediately even without WebSocket) and intercepts Core's re-authentication-required `403` to trigger `ReauthModal`.
   - `useExecute` provides `useInvalidateActionStateAfter` and `waitForUpdate(update)`.
5. **Reactive WebSocket Manager (`web/src/lib/socket.ts`)**:
   - Connects to `/ws/update` when authenticated & user enabled & `disable_websocket_reconnect !== undefined`.
   - Coalesced invalidator (`socket-batching.ts`) + complete invalidation map for ALL 11 resources, Docker, Swarm, Alerts, Updates, Schedules, Variables, ActiveResources.
   - Visibility/online/sleep watchdog (>30s gap reconnects & resyncs).
6. **Per-User Draft Isolation (`useLocalDraft`)**:
   - Draft keys scoped by `currentUserId`; signing out clears only the signed-out user's drafts.
