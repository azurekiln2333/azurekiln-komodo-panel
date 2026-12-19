# Frontend Directory Structure (Vue 3 + TypeScript)

## Canonical Layout (`web/`)

```
web/
├── index.html
├── public/
│   └── favicon.svg                   # Clean solid-fill AzureKiln Komodo emblem (no gradients/filters)
└── src/
    ├── main.ts                       # Entry point: createApp(App), Vue Router, global styles, auth/supporter URLs
    ├── App.vue                       # Root shell: BootScreen (zero flash) -> LoginPage -> AppShell + ToastStack + ReauthModal
    ├── router.ts                     # Vue Router 4 with all 42+ lazy-loaded routes + auth/redirect guards
    ├── monaco.ts                     # Lazy Monaco configuration (YAML, TOML, Dockerfile, TypeScript)
    ├── api/
    │   └── komodo-client/            # Vendored self-contained Komodo TS client (types.ts, responses.ts, terminal.ts, lib.ts, index.ts)
    ├── styles/
    │   ├── tokens.css                # Exact AzureKiln light & dark CSS custom properties
    │   ├── base.css                  # Reset, typography, buttons, forms, segmented, switch, panels, pills, alerts, empty, toasts
    │   ├── shell.css                 # 56px topbar, 236px->68px animated sidebar, mobile drawer, 16px rounded main frame, .boot-screen
    │   ├── dialogs.css               # Modal backdrop/frames (no stray scrollbar-gutter), split login-shell, network-art
    │   ├── console.css               # Data tables, stat cards, metric bars, SVG charts, resource headers, log viewer, terminal frame
    │   ├── transitions.css           # Vue <Transition> animations (fade, modal-pop, drawer-slide, tab-fade, toast-slide, reduced-motion)
    │   └── index.css                 # Ordered CSS entrypoint
    ├── i18n/
    │   ├── index.ts                  # Reactive Vue i18n store, useI18n(), t(), locale switcher (zh-CN | zh-TW | en)
    │   └── locales/
    │       ├── zh-CN.ts              # Simplified Chinese (default)
    │       ├── zh-TW.ts              # Traditional Chinese (satisfies Record<TranslationKey, string>)
    │       └── en.ts                 # English (satisfies Record<TranslationKey, string>)
    ├── lib/
    │   ├── query.ts                  # Lightweight reactive Vue 3 query cache (stale-while-revalidate, polling, keepPreviousData, coalesced invalidation, reset on user change)
    │   ├── hooks.ts                  # komodoClient, useUser, useJwt, useIsAuthenticated, useRead, sendRead, useWrite, useExecute, useInvalidate, usePermissions, useLocalDraft, useDebouncedTermSearch, useTagsFilter, waitForUpdate
    │   ├── socket.ts                 # Reactive WebSocket manager (/ws/update) + coalesced invalidation + full Komodo invalidation table + sleep/online watchdog
    │   ├── theme.ts                  # Reactive Theme store (system | light | dark) synced to [data-theme]
    │   ├── auth-state.ts             # ?token= redemption, passkey_pending, totp_pending, reauthentication modal controller, useLoginOptions
    │   ├── toast.ts                  # Reactive toast store (success | warning | error | info)
    │   ├── targets.ts                # RESOURCE_TARGETS, SIDEBAR_RESOURCES, SETTINGS_RESOURCES, UsableResource, usableResourcePath
    │   └── ...                       # Ported pure Komodo utils (config-access, docker-image, docker-selection, drafts, expiry, formatting, log-html, parse, procedure, providers, server-identity, server-resource-counts, server-version, signing-key, socket-batching, stack-actions, stat-charts, stats, supporter, swarm-nodes, swarm-tasks, sync, tabs, tags, timelength, timezone, user-group, webhook, write-error, batch, utils)
    ├── ui/                           # Pure reusable Vue 3 AzureKiln UI primitives (zero domain coupling)
    │   ├── index.ts
    │   ├── Button.vue / IconButton.vue
    │   ├── Modal.vue / ConfirmModal.vue
    │   ├── DataTable.vue / ListPagination.vue
    │   ├── Tabs.vue / Card.vue / Panel.vue / InfoCard.vue
    │   ├── StatusBadge.vue / Pill.vue / StatBar.vue / ToastStack.vue
    │   ├── PieDonutChart.vue / LineChart.vue   # Lightweight interactive SVG charts (zero heavy chart deps!)
    │   ├── FormField.vue / InputList.vue / CidrWhitelistInput.vue / SearchPicker.vue / Segmented.vue / Switch.vue
    │   ├── ConfigLayout.vue / ConfigSection.vue / ConfigItem.vue
    │   ├── PageFrame.vue / EntityPage.vue / EntityHeader.vue / Breadcrumbs.vue / SectionCard.vue / PageGuard.vue / EmptyState.vue
    │   ├── CodeEditor.vue / DiffEditor.vue     # Lazy Monaco wrappers
    │   ├── CopyButton.vue / RevealOnce.vue / DropdownMenu.vue
    ├── components/
    │   ├── shell/                    # AppShell.vue, Topbar.vue, Sidebar.vue, OmniSearch.vue, KeyboardShortcuts.vue, WebsocketStatus.vue, TopbarAlerts.vue, TopbarUpdates.vue, UserDropdown.vue, LocaleThemeControls.vue
    │   ├── common/                   # TagsFilter, TagBadge, TagsSelector, ExportToml, LogViewer, LogSection, InspectSection, MaintenanceWindows, TimezoneSelector, ExpirySelect, WebhookSection, LoginRecordsTable, TargetFilterBar, FileSource, HashCompare, ScheduleErrorBadge, TemplateSwitch, TemplateQuerySelector, ResourceIcon
    │   ├── config/                   # AccountSelector, ProviderSelector, OrganizationSelector, DeployTarget, ImageRegistryConfig, LinkedRepo, LinksEditor, RunGroups, SecretSelector, ServerIds, SystemCommand, ExtraArgs
    │   ├── credentials/              # ApiKeysSection, SigningKeysSection, PostQuantumStatus
    │   ├── permissions/              # BasePermissionsSection, SpecificPermissionsSection, LevelSelector
    │   ├── docker/                   # ContainerColumns/Table, ContainerPorts, ContainersSection, DockerBatchExecutions, LabelsSection, DockerLink
    │   ├── swarm/                    # SwarmLink, SwarmRemove, SwarmServicesSection, SwarmTasksSection
    │   ├── terminal/                 # XTermView, TerminalSection, NewTerminalModal, TerminalTargetLink
    │   ├── alerts/                   # AlertCard, AlertDetails, AlertLevelBadge, AlertList
    │   ├── updates/                  # UpdateCard, UpdateDetails, UpdateList, ResourceUpdatesSection, UpdateLog
    │   └── user/                     # UserAvatar, UserHeader, UserTable, UserTypeBadge, DeleteUserGroup
    ├── resources/
    │   ├── index.ts                  # ResourceComponents registry map (all 11 resource types)
    │   ├── shared/                   # ResourceTable, ResourceHeader, ResourceLink, ResourceName, ResourceSelector, ResourceMultiSelector, NewResourceModal, DeleteResource, ResourceTags, ResourceDescription, BatchExecutions, BatchPreview, RefreshCache, RemoteFile, ResourceNotFound
    │   └── {server,swarm,stack,deployment,build,repo,procedure,action,sync,builder,alerter}/
    └── pages/
        ├── auth/                     # LoginPage.vue, BootScreen.vue, UserDisabledPage.vue, ReauthModal.vue, WaitingForCore.vue
        ├── dashboard/                # DashboardPage.vue, ActiveResources.vue, DashboardSummary.vue, DashboardRecents.vue, DashboardTables.vue, NoResources.vue
        ├── resources/                # ResourcesPage.vue, ResourcePage.vue
        ├── containers/               # ContainersPage.vue
        ├── docker/                   # ContainerPage.vue, ImagePage.vue, NetworkPage.vue, VolumePage.vue
        ├── stack-service/            # StackServicePage.vue
        ├── swarm/                    # SwarmNodePage, SwarmStackPage, SwarmServicePage, SwarmTaskPage, SwarmConfigPage, SwarmSecretPage
        ├── stats/                    # StatsPage.vue
        ├── schedules/                # SchedulesPage.vue
        ├── terminals/                # TerminalsPage.vue, TerminalPage.vue
        ├── alerts/                   # AlertsPage.vue, AlertPage.vue
        ├── updates/                  # UpdatesPage.vue, UpdatePage.vue
        ├── profile/                  # ProfilePage.vue, AuthSecuritySections.vue
        ├── user/                     # UserPage.vue, UserGroupPage.vue
        └── settings/                 # SettingsPage.vue, CoreInfoBanner.vue, VariablesTab, TagsTab, ProvidersTab, UsersTab, OnboardingTab, SupporterTab, login/{SettingsLoginTab, LoginProviderPage, TrustedIssuerPage}
```
