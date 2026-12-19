# Frontend Quality Guidelines (Vue 3)

## Mandatory Checks

1. `npm run typecheck` (`vue-tsc --noEmit`) exits with 0 errors.
2. `npm run build` (`vite build`) produces clean `web/dist/` bundle.
3. `npm test` (`node --test test/server/*.test.mjs test/frontend/*.test.mjs`) passes 100%.
4. Identical key sets across `zh-CN.ts`, `zh-TW.ts`, and `en.ts`; zero hardcoded English UI text.
5. Zero first-paint login flash (`.boot-screen` renders until initial auth check completes).
6. Smooth UI transitions (`220ms`/`240ms` sidebar/drawer, Vue `<Transition>` modals/tabs/toasts) honoring `prefers-reduced-motion: reduce`.

## Security, Bundle & Runtime Compatibility Rules

- **Slim Alpine Runtime Compatibility**: Never rely on exotic `Intl` locale identifiers (e.g., `en-CA`) that require `icu-data-full` — use universal ISO/UTC/numeric formatting or standard `en-US` / `zh-CN` / `zh-TW` with safe fallback!
- **ANSI Log Sanitization**: Always sanitize HTML from `ansi-to-html` with `sanitize-html` before using `v-html` (`v-html` on unsanitized data is FORBIDDEN!).
- **Lazy Heavy Modules**: Dynamic-import Monaco Editor and `@xterm/xterm` so initial login & dashboard bundle stays ultra-fast and compact!
- **Zero React / Zero Mantine / Zero `mogh_ui`**: Pure Vue 3 + TypeScript + AzureKiln CSS only.
- **Zero Modifications to `komodo-main`**: All API calls go to `window.location.origin` (or `import.meta.env.VITE_KOMODO_HOST || window.location.origin`).
- **Strictly Forbidden: `rg.exe` / Multi-Threaded Disk Scanning**: Coordinator and all Pi workers MUST NEVER invoke `rg.exe` (ripgrep), `grep` tool scans across large directories, or recursive directory scans (`Get-ChildItem -Recurse` over `Temp` / `node_modules` / repo roots). Read specific known file paths directly to avoid CPU spikes.
