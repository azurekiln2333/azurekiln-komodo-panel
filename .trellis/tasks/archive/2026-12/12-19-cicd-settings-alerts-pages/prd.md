# Child PRD: CI/CD, Sync, Schedules, Settings, Users, Permissions, Alerts & Updates

## Scope & Owned Files

- **Pi-3 slice**: `web/src/pages/schedules/*`, `web/src/resources/build/*`, `web/src/resources/repo/*`, `web/src/resources/procedure/*`, `web/src/resources/action/*`, `web/src/resources/sync/*`, `web/src/resources/shared/*`
- **Pi-4 slice**: `web/src/pages/settings/*` (excluding `login/`), `web/src/pages/user/*`, `web/src/pages/alerts/*`, `web/src/pages/updates/*`, `web/src/pages/resources/*`, `web/src/components/alerts/*`, `web/src/components/updates/*`, `web/src/components/permissions/*`, `web/src/components/user/*`, `web/src/resources/builder/*`, `web/src/resources/alerter/*`

## Requirements (100% Parity with `komodo-main/ui`)

1. **Shared Resource Engine (`web/src/resources/shared/*`)**:
   - Generic `ResourceTable` (search, tags filter, template filter, available-updates filter, server-side sorting, pagination, multi-select batch executions, new resource modal), `ResourceHeader`, `ResourceLink`, `ResourceName`, `ResourceSelector`, `ResourceMultiSelector`, `NewResourceModal` (create & copy for all 11 types), `DeleteResource`, `ResourceTags`, `ResourceDescription`, `BatchExecutions`, `BatchPreview`, `RefreshCache`, `RemoteFile`.
   - `ResourcesListPage` (`/:type`) & `ResourceDetailPage` (`/:type/:id`, supporting name->id redirect, breadcrumbs, copy, export TOML, header, updates, executions, config/tabs).
2. **Build (`/builds`, `/builds/:id`)**: Info, Monaco Dockerfile editor (`WriteBuildFileContents`, `RefreshBuildCache`), Versions (`ListBuildVersions`), Monthly Stats (`GetBuildMonthlyStats`), Linked Deployments, Config (Builder, LinkedRepo, ImageRegistry, BuildArgs/SecretArgs, ExtraArgs w/ `ListCommonBuildExtraArgs`, Labels, PreBuild, Webhook), Executions (`RunBuild`, `BatchRunBuild`, `CancelBuild`).
3. **Repo (`/repos`, `/repos/:id`)**: Clone/Pull/Build/Cancel (`CloneRepo`, `PullRepo`, `BuildRepo`, `CancelRepoBuild` + Batch), `RefreshRepoCache`, Linked Resources (Builds/Stacks/Syncs), Config (Server/Builder, GitProvider, Branch/Commit, OnClone/OnPull, Webhook).
4. **Procedure (`/procedures`, `/procedures/:id`)**: Visual Stage & Execution editor (add/reorder/toggle stages & parallel executions across all execution types), Schedule config + error badge, Webhook, Executions (`RunProcedure`, `BatchRunProcedure`, `CancelProcedure`).
5. **Action (`/actions`, `/actions/:id`)**: Monaco TypeScript editor (`file_contents`), Arguments editor, Last Run output viewer, Schedule config, Webhook, Executions (`RunAction`, `BatchRunAction`, `CancelAction`).
6. **ResourceSync (`/resource-syncs`, `/resource-syncs/:id`)**: Pending changes & diff viewer (`MonacoDiffEditor`), Run Preview & Commit Preview, Sync TOML editor (`WriteSyncFileContents`, `RefreshResourceSyncPending`), Config (Repo/FilesOnHost/UI-defined, Managed, IncludeResources/Variables/UserGroups, Webhook), Executions (`RunSync`, `CommitSync`).
7. **Schedules (`/schedules`)**: `ListSchedules` with search, tag filter, server-side sort, pagination, inline `Update<Type>` enable switch.
8. **Builder (`/builders`, `/builders/:id`)**: AWS / Server / URL builder types, instance type picker, full config & CRUD.
9. **Alerter (`/alerters`, `/alerters/:id`)**: Endpoint types (Slack, Discord, Ntfy, Pushover, Custom), AlertTypes selector, Resources / ExceptResources selector, `TestAlerter`, `SendAlert`, full config & CRUD.
10. **Settings (`/settings`) — ALL 9 Tabs + CoreInfo & Maintenance**:
    - `CoreInfo` banner (Title, Public Key copy, full JSON modal) + **Maintenance Actions** panel (admin only: `ClearRepoCache`, `BackupCoreDatabase`, `GlobalAutoUpdate`, `RotateAllServerKeys`, `RotateCoreKeys`, `RotateEncryptionKey`).
    - Tab 1: **Variables** (`ListVariables`, `ListSecrets`, `CreateVariable`, `UpdateVariableValue`, `UpdateVariableDescription`, `UpdateVariableIsSecret`, `DeleteVariable`).
    - Tab 2: **Tags** (`ListTags`, `CreateTag`, `RenameTag`, `UpdateTagColor`, `DeleteTag`).
    - Tab 3: **Builders** (embedded Builder resource table).
    - Tab 4: **Alerters** (embedded Alerter resource table).
    - Tab 5: **Providers** (admin: GitProvider & ImageRegistry accounts CRUD + from-config read-only lists).
    - Tab 6: **Users & User Groups** (admin: `ListUsers`, `CreateLocalUser`, `CreateServiceUser`, `DeleteUser`, `ListUserGroups`, `CreateUserGroup`, `DeleteUserGroup`).
    - Tab 7: **Login** (mounts `SettingsLoginTab` from Child Task 4).
    - Tab 8: **Onboarding Keys** (admin: `ListOnboardingKeys`, `CreateOnboardingKey`, `UpdateOnboardingKey`, `DeleteOnboardingKey`).
    - Tab 9: **Supporter** (super-admin: Supporter key config via `mogh_supporter`).
11. **User Detail (`/users/:id`) & User Group Detail (`/user-groups/:id`)**:
    - User: Enable/Disable, Make/Take Admin, End Sessions, Create Server/Build toggles, Member Groups add/remove, Service User description (`UpdateServiceUserDescription`) + Signing/API Keys, Base & Specific Permissions (`UpdatePermissionOnResourceType`, `UpdatePermissionOnTarget`, `ListPermissions`, `ListUserTargetPermissions`), Login Records, Workload user notice + link to Trusted Issuer.
    - User Group: Rename, Delete, Everyone switch (`SetEveryoneUserGroup`), Add/Remove/Set users, Base & Specific Permissions.
12. **Alerts (`/alerts`, `/alerts/:id`) & Updates (`/updates`, `/updates/:id`)**:
    - Alerts: filter by resolved/level/resource, Alert detail with `CloseAlert`, alert data rendering.
    - Updates: filter by target/operation/status, Update detail with stage-by-stage stdout/stderr logs (`LogViewer`), duration, operator, status badge.

## Acceptance Criteria

- [ ] Every Read/Write/Execute RPC for CI/CD, Sync, Schedules, Settings, Maintenance, Users/Groups/Permissions, Builders, Alerters, Alerts, and Updates is wired and reachable in UI.
- [ ] All strings translated in `zh-CN`, `zh-TW`, and `en`.
