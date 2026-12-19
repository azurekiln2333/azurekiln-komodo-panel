# Child PRD: AzureKiln Design System, UI Kit & Console Shell

## Scope & Owned Files

- `web/src/styles/tokens.css`, `base.css`, `shell.css`, `dialogs.css`, `console.css`
- `web/src/ui/*` (Button, Modal, ConfirmModal, DataTable, Tabs, Card, StatusBadge, StatBar, Toast, FormFields, ConfigLayout, PageFrame, CodeEditor, CopyButton, RevealOnce, DropdownMenu, index.ts)
- `web/src/components/shell/*` (AppShell, Topbar, Sidebar, OmniSearch, KeyboardShortcuts, WebsocketStatus, TopbarAlerts, TopbarUpdates, UserDropdown, LocaleThemeControls)
- `web/src/components/common/*` (TagsFilter, TagBadge, TagsSelector, ExportToml, LogViewer, LogSection, InspectSection, MaintenanceWindows, TimezoneSelector, ExpirySelect, WebhookSection, LoginRecordsTable, TargetFilterBar, FileSource, HashCompare, ScheduleErrorBadge, TemplateSwitch, TemplateQuerySelector)
- `web/src/components/config/*` (AccountSelector, ProviderSelector, OrganizationSelector, DeployTarget, ImageRegistryConfig, LinkedRepo, LinksEditor, RunGroups, SecretSelector, ServerIds, SystemCommand, ExtraArgs)

## Requirements

1. Pixel-accurate design system aligned with `E:\MyNewProjects\WebProjects\azurekiln-gateway-checkin`:
   - Exact CSS custom properties (`#eef3fb`, `#fff`, `#f6f8fc`, `#edf1f8`, `#0052cc`, `#dae2ff`, `#003d9b`, `#1f7a52`, `#96650a`, `#b3363b`, dark `#0d1016` / `#151c28` / `#2467d2`).
   - 56px Topbar, 236px Collapsible Sidebar (68px icon rail + `<1024px` slide-over drawer), rounded `16px` Main surface.
   - Light / Dark / System theme support via `data-theme`.
2. Full Console Shell parity with `komodo-main/ui/src/app/`:
   - All sidebar nav links (Dashboard, Containers, Terminals, Stats; Resources: Servers, Swarms, Stacks, Deployments, Builds, Repos, Procedures, Actions, Syncs; Notifications: Alerts, Updates; Schedules, Settings).
   - OmniSearch (`Shift+S`) searching pages + all 11 resource types + containers with `clearOnClose` toggle.
   - Keyboard Shortcuts modal (`Shift+H/G/Z/D/B/R/P/X/E/V/S/N/T/C`, `Meta+Enter` Save).
   - Live WebSocket connection status indicator with click-to-reconnect.
   - Topbar Alerts dropdown (unresolved alerts badge & quick list), Updates dropdown (in-progress & recent updates), API Docs (`/docs`), Docs link, Core version badge, Language switcher (`简/繁/EN`), Theme switcher, Multi-account User dropdown (`AccountsMenu` parity: switch accounts, add account, profile link, sign out).
3. All shared UI primitives & config widgets cleanly typed, accessible, and i18n-enabled via `useI18n()`.

## Acceptance Criteria

- [ ] Visual tokens and shell geometry strictly align with `azurekiln-gateway-checkin`.
- [ ] Zero Mantine / `mogh_ui` imports.
- [ ] All strings go through `useI18n()`.
