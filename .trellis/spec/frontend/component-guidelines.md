# Frontend Component, Transition & Design System Guidelines (Vue 3)

## Visual Alignment with `azurekiln-gateway-checkin`

Every component uses Vue 3 `<script setup lang="ts">` and matches `E:\MyNewProjects\WebProjects\azurekiln-gateway-checkin\web\src\` (including commit `b26b397`):

### Design Tokens (`web/src/styles/tokens.css`)
- **Light**: `--bg: #eef3fb`, `--panel: #fff`, `--panel-2: #f6f8fc`, `--panel-3: #edf1f8`, `--hover: #f2f6fd`, `--border: #e1e7f1`, `--border-strong: #ccd5e4`, `--text: #191c1e`, `--text-2: #3d4352`, `--muted: #61708a`, `--faint: #758299`, `--accent: #0052cc`, `--accent-2: #003d9b`, `--accent-weak: #eaf2ff`, `--accent-fixed: #dae2ff`, `--accent-text: #003d9b`, `--ok: #1f7a52`, `--ok-weak: #e4f6ec`, `--warn: #96650a`, `--warn-weak: #fff4e0`, `--danger: #b3363b`, `--danger-weak: #ffeded`, radii `4/8/12/16px`.
- **Dark**: `--bg: #0d1016`, `--panel: #151c28`, `--panel-2: #1b2432`, `--panel-3: #232e40`, `--hover: #202b3b`, `--border: #2b374b`, `--border-strong: #40516b`, `--text: #eaf0fa`, `--text-2: #c5d2e4`, `--muted: #a1b0c7`, `--faint: #8898b1`, `--accent: #2467d2`, `--accent-2: #1b59bd`, `--accent-weak: #1b3052`, `--accent-fixed: #233d67`, `--accent-text: #a5c6ff`, `--ok: #66d5a0`, `--ok-weak: #13362c`, `--warn: #f6be69`, `--warn-weak: #3c2c17`, `--danger: #ff9498`, `--danger-weak: #411f26`.

### Required UI Motion & Transitions (`web/src/styles/transitions.css` & `shell.css`)
1. **Zero First-Paint Flash**: Mount `.boot-screen` (neutral solid `--bg` + centered brand mark + subtle spinner) until initial auth/`/user` check resolves. Never flash `.app` before redirecting to `/login`, and never flash `/login` for authenticated sessions.
2. **Animated Sidebar Collapse & Expand**:
   - `.layout` transitions `grid-template-columns 220ms cubic-bezier(0.22, 1, 0.36, 1)` between `236px` and `68px`.
   - `.nav-item .name`, `.count`, `.nav-group-label` smoothly transition `opacity 180ms ease` + `width 220ms cubic-bezier(0.22, 1, 0.36, 1)` instead of popping with `display: none`.
3. **Animated Mobile Drawer**:
   - `.sidebar` slides with `transform 240ms cubic-bezier(0.22, 1, 0.36, 1)` from `translateX(-100%)` to `translateX(0)`.
   - `.nav-overlay` fades opacity smoothly (`240ms ease`).
4. **Vue `<Transition>` Primitives**:
   - `modal-pop`: backdrop opacity `180ms ease` + `.modal` opacity & `translateY(8px) scale(0.98)` -> `translateY(0) scale(1)` (`200ms cubic-bezier(0.22, 1, 0.36, 1)`). Remove stray `scrollbar-gutter: stable` from `.modal`.
   - `route-fade`: subtle content entrance (`150ms ease`, `opacity` + `translateY(4px)`).
   - `tab-fade`: smooth tab panel crossfade (`150ms ease`).
   - `toast-slide`: `<TransitionGroup>` enter/leave from right (`220ms cubic-bezier(0.22, 1, 0.36, 1)`).
   - `dropdown-pop`: compact topbar/menu pop (`140ms ease`).
   - Respect `@media (prefers-reduced-motion: reduce)` by disabling all non-essential transitions/animations.

### Dashboard & Visualization Views (Full Komodo Parity)
- **Summary Pie/Donut Cards (`PieDonutChart.vue`)**: Lightweight reactive SVG donut ring with semantic segment colors (OK/Running/Healthy, Stopped/Idle, Building/Deploying, Error/Unhealthy, Disabled/Unknown), interactive hover legend, and click-through to each resource list.
- **Historical Multi-Server & Single-Server Line Charts (`LineChart.vue`)**: Lightweight reactive SVG time-series chart with smooth gridlines, Y-axis ticks, time-bucket X-axis formatting, interactive crosshair + hover tooltip sorted busiest-first, and multi-server color legend (zero heavy chart library overhead!).
- **All Dashboard Modes**: Active Resources live banner, Summary grid, Recents view, Full Tables view (`ShowTables` toggle), inline Server CPU/RAM/Disk bars (`ServerShowStats` toggle), Export TOML modal, and No-Resources onboarding card.

### Split Login Page (`LoginPage.vue`)
- Exact `.login-shell` 2-column split (`.login-story` left with clean brand mark, eyebrow, headline, SVG `.network-art` topology; `.login-main` right with lock emblem, eyebrow, form, SSO buttons, Passkey button, 2FA TOTP/Recovery challenge, top-right Language + Theme switcher). No marketing footer fluff.
