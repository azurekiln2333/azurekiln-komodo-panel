# Frontend Development Guidelines

> Decoupled **Vue 3 + TypeScript + Vite** SPA with AzureKiln Design System (aligned 1:1 with `azurekiln-gateway-checkin`), smooth UI transitions, tri-lingual i18n (`zh-CN`, `zh-TW`, `en`), and 100% Komodo Core API & feature parity.

---

## Pre-Development Checklist

Before writing or editing anything in `web/src/`:

1. **Tech Stack Alignment (`Node + Vue 3 + TypeScript`)**: Match `E:\MyNewProjects\WebProjects\azurekiln-gateway-checkin` using Vue 3 `<script setup lang="ts">` SFCs, Vue Router 4, Vite 8, and clean TypeScript composables (`@/`). Zero React, zero Mantine, zero `mogh_ui`.
2. **Design & Motion Parity with `azurekiln-gateway-checkin` (incl. commit `b26b397`)**:
   - Exact color palette (`#eef3fb` bg, `#fff` panel, `#0052cc` accent, `#dae2ff` active nav pill, dark mode `#0d1016` / `#151c28` / `#2467d2`).
   - Neutral `.boot-screen` before first auth/user check resolves (zero console-shell flash or login flash!).
   - Smooth transitions: sidebar collapse/expand (`220ms cubic-bezier(0.22, 1, 0.36, 1)` on grid columns + nav label opacity/width), mobile drawer slide + overlay fade (`240ms`), Vue `<Transition>` on modals/drawers/tabs/toasts/route views, honoring `@media (prefers-reduced-motion: reduce)`.
   - Clean solid fills (no garish gradients or heavy drop shadows); clean rounded `16px` main workspace frame; no stray `scrollbar-gutter: stable` on modals.
3. **100% Tri-Lingual i18n**: Every visible string, label, placeholder, aria-label, title, modal, confirmation, empty state, and toast MUST go through `useI18n()` / `t('...')` with entries in ALL THREE locales: `zh-CN` (default), `zh-TW`, and `en`. Zero hardcoded English UI strings.
4. **100% Type-Safe Komodo API**: Always call Komodo APIs via Vue composables (`useRead`, `useWrite`, `useExecute`, `komodoClient()`, `mogh_auth_client`) using vendored types from `web/src/api/komodo-client/`.
5. **100% Feature & Dashboard Parity**: Include ALL Komodo dashboard views (Active Resources banner, Summary pie/donut breakdown cards, Recents view, Tables view, Server Show Stats bars, Multi-server & Per-server Historical SVG Line Charts, Export TOML), ALL 11 resource types, ALL 42+ routes, and ALL 347 Core RPCs + 10 Terminal methods + SSO/2FA/Passkey!
6. **Lean Bundle & Runtime Compatibility**: Avoid bloated UI/chart libraries; use lightweight reactive SVG charts (`PieDonutChart.vue`, `LineChart.vue`) and lazy-load Monaco Editor and `@xterm/xterm` only when mounted. Avoid exotic ICU locale strings (compatible with slim Alpine `nodejs` runtime!).

---

## Guidelines Index

| Guide | Description | Status |
|-------|-------------|--------|
| [Directory Structure](./directory-structure.md) | `web/src/` Vue 3 SFC & composable layout | Complete |
| [Component Guidelines](./component-guidelines.md) | AzureKiln tokens, UI transitions, Vue 3 UI kit, Dashboard & Login patterns | Complete |
| [Hook Guidelines](./hook-guidelines.md) | Vue composables (`useRead`, `useWrite`, `useExecute`, WS, permissions, drafts) | Complete |
| [State Management](./state-management.md) | Reactive query cache, Auth tokens, Theme, i18n, UI state | Complete |
| [Quality Guidelines](./quality-guidelines.md) | Testing, accessibility, bundle size, forbidden patterns | Complete |
| [Type Safety](./type-safety.md) | Strict TypeScript + `vue-tsc` + Komodo client types + i18n key parity | Complete |

---

## Quality Check

- [ ] `npm run typecheck` (`vue-tsc --noEmit`) exits with 0 errors.
- [ ] `npm run build` (`vite build`) produces clean `web/dist/` bundle.
- [ ] Every UI string exists in `zh-CN`, `zh-TW`, and `en` with identical key sets.
- [ ] All transitions smooth (`220ms`/`240ms`), zero login flash, zero horizontal overflow across mobile/tablet/desktop in light & dark mode.
