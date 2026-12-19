# Child PRD: Tri-Lingual i18n & Auth/SSO/2FA/Passkey/Profile/Login-Admin

## Scope & Owned Files

- `web/src/i18n/index.tsx`, `web/src/i18n/locales/zh-CN.ts`, `web/src/i18n/locales/zh-TW.ts`, `web/src/i18n/locales/en.ts`
- `web/src/pages/auth/LoginPage.tsx`, `UserDisabledPage.tsx`, `ReauthModal.tsx`, `WaitingForCore.tsx`
- `web/src/pages/profile/ProfilePage.tsx`, `AuthSecuritySections.tsx`
- `web/src/pages/settings/login/SettingsLoginTab.tsx`, `LoginProviderPage.tsx`, `TrustedIssuerPage.tsx`
- `web/src/components/credentials/ApiKeysSection.tsx`, `SigningKeysSection.tsx`, `PostQuantumStatus.tsx`

## Requirements

1. **Tri-Lingual i18n (`zh-CN` default, `zh-TW`, `en`)**:
   - Comprehensive translation dictionaries covering EVERY domain: auth/SSO/2FA/Passkey, navigation, dashboard, all 11 resource types, Docker, Swarm, Terminals, Stats, Schedules, Alerts, Updates, Settings, Profile, Users/Permissions, common actions/statuses/errors/shortcuts.
   - Compile-time key equality (`zh-TW` and `en` `satisfies Record<TranslationKey, string>`).
   - Interpolation support (`t('key', { count, name })`), runtime locale switcher persisted in `localStorage`.
2. **AzureKiln Split Login Page (`LoginPage.tsx`)**:
   - Aligned with `azurekiln-gateway-checkin`'s `LoginGate.vue` split 2-column `.login-shell` (left `.login-story` brand + SVG node topology illustration + footer; right `.login-main` form + top-right language/theme toggles).
   - Fetches `GetLoginOptions` via `mogh_auth_client`.
   - Local Username/Password Login + Local Sign Up toggle (honoring `registration_disabled` / `local_registration_disabled`).
   - Full SSO External Login Providers (OIDC, GitHub, Google, plus all custom DB providers): icon, provider name, redirect to `/auth/<provider>/login`, auto-redirect honoring `?disableAutoLogin=true`, `?backto=` preservation, `?token=` redemption (`ExchangeForJwt`), error query display.
   - 2FA TOTP challenge & Recovery Code challenge views.
   - Passkey / WebAuthn login flow (`passkey_pending` + direct Passkey sign-in).
   - Re-authentication modal when Core returns reauth-required `403`.
3. **Profile Security & Credentials (`ProfilePage.tsx`)**:
   - Change Username, Change Password, Enroll/Confirm/Unenroll TOTP 2FA (with QR/secret & RevealOnce recovery codes), Register/Remove Passkeys, Toggle `external_skip_2fa`, Link/Unlink External SSO Providers, Log Out Everywhere (`EndUserSessions`).
   - Full `SigningKeysSection` (create/register public key, RevealOnce private key, CIDR whitelist, expiry, Post-Quantum ML-DSA-65 enrollment badge, toggle enabled, delete) and `ApiKeysSection` (create, RevealOnce key+secret, CIDR whitelist, expiry, toggle enabled, delete).
   - Recent `LoginRecordsTable`.
4. **Super-Admin Login Providers & Trusted Issuers**:
   - `SettingsLoginTab` showing Login Providers table (static read-only + stored CRUD), Trusted Issuers table (stored CRUD), and global `LoginRecordsTable`.
   - `LoginProviderPage` (`/settings/login-providers/:id`): full edit/create/delete for OIDC / GitHub / Google providers (client ID/secret, redirect host, scopes, groups claim, allowed/admin groups, registration toggle, token exchange).
   - `TrustedIssuerPage` (`/settings/trusted-issuers/:id`): full edit/create/delete for Workload Identity issuers (Discovery, JWKS URI, Static keys; TokenReview explicitly excluded; audiences, max token age, claim matching rules mapped to UserGroups).

## Acceptance Criteria

- [ ] All 3 locales (`zh-CN`, `zh-TW`, `en`) compile with identical key sets.
- [ ] All Komodo `/auth/*` login, SSO, 2FA, Passkey, Profile, LoginProvider, and TrustedIssuer flows implemented.
