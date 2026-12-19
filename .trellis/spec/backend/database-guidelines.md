# Database & State Guidelines

## Stateless Architecture

`azurekiln-komodo-panel` is intentionally **stateless** on the backend:

- **Zero local database, zero local file store, zero duplicated user/session DB.**
- All persistent resources, users, permissions, variables, tags, API keys, signing keys, OIDC/OAuth login providers, trusted issuers, alerts, updates, and server stats live exclusively in **Komodo Core** (`KOMODO_UPSTREAM`).
- Browser-local UI preferences ONLY (locale `zh-CN`/`zh-TW`/`en`, theme `system`/`light`/`dark`, sidebar collapsed state, per-user unsaved form drafts scoped by user ID, table column/sort preferences, omni-search clear-on-close) are stored in `localStorage`.
- Authentication JWT tokens are managed strictly through `mogh_auth_client`'s `LOGIN_TOKENS` store (matching official Komodo UI multi-account semantics).

## Forbidden Patterns

- Do NOT add SQLite, MongoDB, Redis, or file-based credential storage to `server/`.
- Do NOT intercept, store, or re-sign Komodo JWTs or OAuth tokens in `server/`.
- Do NOT add a separate login gate in front of Komodo's own `/auth/*` system — Komodo Core is the single source of truth for authentication, RBAC, SSO, 2FA, and Passkeys.
