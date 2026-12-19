# Exhaustive Komodo Core API & Official UI Feature Matrix

> Auto-extracted from `E:/MyNewProjects/ServerProjects/komodo-main` (v2.4.0). Every item MUST be covered in `azurekiln-komodo-panel`.

## ReadResponses (146 RPCs)

### Core (6)
`GetVersion`, `GetCoreInfo`, `ListSecrets`, `ListGitProvidersFromConfig`, `ListImageRegistriesFromConfig`, `ListActiveResources`

### SWARM (21)
`GetSwarmsSummary`, `GetSwarm`, `GetSwarmActionState`, `ListSwarms`, `ListFullSwarms`, `InspectSwarm`, `ListSwarmNodes`, `InspectSwarmNode`, `ListSwarmConfigs`, `InspectSwarmConfig`, `ListSwarmSecrets`, `InspectSwarmSecret`, `ListSwarmStacks`, `InspectSwarmStack`, `ListSwarmTasks`, `InspectSwarmTask`, `ListSwarmServices`, `InspectSwarmService`, `GetSwarmServiceLog`, `SearchSwarmServiceLog`, `ListSwarmNetworks`

### SERVER (8)
`GetServersSummary`, `GetServerResourceCounts`, `GetServer`, `GetServerState`, `GetPeripheryInformation`, `GetServerActionState`, `ListServers`, `ListFullServers`

### TERMINAL (1)
`ListTerminals`

### DOCKER (15)
`GetContainersSummary`, `ListAllContainers`, `ListContainers`, `InspectContainer`, `GetResourceMatchingContainer`, `GetContainerLog`, `SearchContainerLog`, `ListComposeProjects`, `ListNetworks`, `InspectNetwork`, `ListImages`, `InspectImage`, `ListImageHistory`, `ListVolumes`, `InspectVolume`

### SERVER STATS (4)
`GetSystemInformation`, `GetSystemStats`, `GetHistoricalServerStats`, `ListSystemProcesses`

### STACK (14)
`GetStacksSummary`, `GetStack`, `GetStackActionState`, `GetStackLog`, `SearchStackLog`, `InspectStackContainer`, `InspectStackSwarmService`, `InspectStackSwarmInfo`, `ListStacks`, `ListFullStacks`, `ListStackServices`, `ListAllStackServices`, `ListCommonStackExtraArgs`, `ListCommonStackBuildExtraArgs`

### DEPLOYMENT (12)
`GetDeploymentsSummary`, `GetDeployment`, `GetDeploymentContainer`, `GetDeploymentActionState`, `GetDeploymentStats`, `GetDeploymentLog`, `SearchDeploymentLog`, `InspectDeploymentContainer`, `InspectDeploymentSwarmService`, `ListDeployments`, `ListFullDeployments`, `ListCommonDeploymentExtraArgs`

### BUILD (8)
`GetBuildsSummary`, `GetBuild`, `GetBuildActionState`, `GetBuildMonthlyStats`, `ListBuilds`, `ListFullBuilds`, `ListBuildVersions`, `ListCommonBuildExtraArgs`

### REPO (5)
`GetReposSummary`, `GetRepo`, `GetRepoActionState`, `ListRepos`, `ListFullRepos`

### PROCEDURE (5)
`GetProceduresSummary`, `GetProcedure`, `GetProcedureActionState`, `ListProcedures`, `ListFullProcedures`

### ACTION (5)
`GetActionsSummary`, `GetAction`, `GetActionActionState`, `ListActions`, `ListFullActions`

### SCHEDULE (1)
`ListSchedules`

### SYNC (5)
`GetResourceSyncsSummary`, `GetResourceSync`, `GetResourceSyncActionState`, `ListResourceSyncs`, `ListFullResourceSyncs`

### BUILDER (4)
`GetBuildersSummary`, `GetBuilder`, `ListBuilders`, `ListFullBuilders`

### ALERTER (4)
`GetAlertersSummary`, `GetAlerter`, `ListAlerters`, `ListFullAlerters`

### TOML (2)
`ExportAllResourcesToToml`, `ExportResourcesToToml`

### TAG (2)
`GetTag`, `ListTags`

### USER (11)
`GetUsername`, `GetPermission`, `FindUser`, `ListUsers`, `ListApiKeys`, `ListApiKeysForServiceUser`, `ListSigningKeys`, `ListSigningKeysForServiceUser`, `ListLoginRecords`, `ListPermissions`, `ListUserTargetPermissions`

### USER GROUP (2)
`GetUserGroup`, `ListUserGroups`

### UPDATE (2)
`GetUpdate`, `ListUpdates`

### ALERT (2)
`ListAlerts`, `GetAlert`

### VARIABLE (2)
`GetVariable`, `ListVariables`

### PROVIDER (4)
`GetGitProviderAccount`, `ListGitProviderAccounts`, `GetImageRegistryAccount`, `ListImageRegistryAccounts`

### ONBOARDING KEY (1)
`ListOnboardingKeys`

## WriteResponses (119 RPCs)

### RESOURCE (1)
`UpdateResourceMeta`

### SWARM (5)
`CreateSwarm`, `CopySwarm`, `DeleteSwarm`, `UpdateSwarm`, `RenameSwarm`

### SERVER (8)
`CreateServer`, `CopyServer`, `DeleteServer`, `UpdateServer`, `RenameServer`, `CreateNetwork`, `UpdateServerPublicKey`, `RotateServerKeys`

### TERMINAL (4)
`CreateTerminal`, `DeleteTerminal`, `DeleteAllTerminals`, `BatchDeleteAllTerminals`

### STACK (9)
`CreateStack`, `CopyStack`, `DeleteStack`, `UpdateStack`, `RenameStack`, `WriteStackFileContents`, `RefreshStackCache`, `CheckStackForUpdate`, `BatchCheckStackForUpdate`

### DEPLOYMENT (8)
`CreateDeployment`, `CopyDeployment`, `CreateDeploymentFromContainer`, `DeleteDeployment`, `UpdateDeployment`, `RenameDeployment`, `CheckDeploymentForUpdate`, `BatchCheckDeploymentForUpdate`

### BUILD (7)
`CreateBuild`, `CopyBuild`, `DeleteBuild`, `UpdateBuild`, `RenameBuild`, `WriteBuildFileContents`, `RefreshBuildCache`

### REPO (6)
`CreateRepo`, `CopyRepo`, `DeleteRepo`, `UpdateRepo`, `RenameRepo`, `RefreshRepoCache`

### PROCEDURE (5)
`CreateProcedure`, `CopyProcedure`, `DeleteProcedure`, `UpdateProcedure`, `RenameProcedure`

### ACTION (5)
`CreateAction`, `CopyAction`, `DeleteAction`, `UpdateAction`, `RenameAction`

### SYNC (8)
`CreateResourceSync`, `CopyResourceSync`, `DeleteResourceSync`, `UpdateResourceSync`, `RenameResourceSync`, `CommitSync`, `WriteSyncFileContents`, `RefreshResourceSyncPending`

### BUILDER (5)
`CreateBuilder`, `CopyBuilder`, `DeleteBuilder`, `UpdateBuilder`, `RenameBuilder`

### ALERTER (5)
`CreateAlerter`, `CopyAlerter`, `DeleteAlerter`, `UpdateAlerter`, `RenameAlerter`

### ONBOARDING KEY (3)
`CreateOnboardingKey`, `UpdateOnboardingKey`, `DeleteOnboardingKey`

### USER (5)
`PushRecentlyViewed`, `SetLastSeenUpdate`, `CreateLocalUser`, `EndUserSessions`, `DeleteUser`

### SERVICE USER (8)
`CreateServiceUser`, `UpdateServiceUserDescription`, `CreateApiKeyForServiceUser`, `DeleteApiKeyForServiceUser`, `CreateSigningKeyForServiceUser`, `DeleteSigningKeyForServiceUser`, `UpdateApiKey`, `UpdateSigningKey`

### USER GROUP (7)
`CreateUserGroup`, `RenameUserGroup`, `DeleteUserGroup`, `AddUserToUserGroup`, `RemoveUserFromUserGroup`, `SetUsersInUserGroup`, `SetEveryoneUserGroup`

### PERMISSIONS (4)
`UpdateUserAdmin`, `UpdateUserBasePermissions`, `UpdatePermissionOnResourceType`, `UpdatePermissionOnTarget`

### TAG (4)
`CreateTag`, `DeleteTag`, `RenameTag`, `UpdateTagColor`

### VARIABLE (5)
`CreateVariable`, `UpdateVariableValue`, `UpdateVariableDescription`, `UpdateVariableIsSecret`, `DeleteVariable`

### PROVIDER (6)
`CreateGitProviderAccount`, `UpdateGitProviderAccount`, `DeleteGitProviderAccount`, `CreateImageRegistryAccount`, `UpdateImageRegistryAccount`, `DeleteImageRegistryAccount`

### ALERT (1)
`CloseAlert`

## ExecuteResponses (82 RPCs)

### STACK (15)
`DeployStack`, `BatchDeployStack`, `DeployStackIfChanged`, `BatchDeployStackIfChanged`, `CancelStackDeploy`, `PullStack`, `BatchPullStack`, `StartStack`, `RestartStack`, `StopStack`, `PauseStack`, `UnpauseStack`, `DestroyStack`, `BatchDestroyStack`, `RunStackService`

### DEPLOYMENT (11)
`Deploy`, `BatchDeploy`, `CancelDeploy`, `PullDeployment`, `StartDeployment`, `RestartDeployment`, `PauseDeployment`, `UnpauseDeployment`, `StopDeployment`, `DestroyDeployment`, `BatchDestroyDeployment`

### BUILD (3)
`RunBuild`, `BatchRunBuild`, `CancelBuild`

### REPO (7)
`CloneRepo`, `BatchCloneRepo`, `PullRepo`, `BatchPullRepo`, `BuildRepo`, `BatchBuildRepo`, `CancelRepoBuild`

### PROCEDURE (3)
`RunProcedure`, `BatchRunProcedure`, `CancelProcedure`

### ACTION (3)
`RunAction`, `BatchRunAction`, `CancelAction`

### SYNC (1)
`RunSync`

### ALERTER (2)
`TestAlerter`, `SendAlert`

### SERVER (21)
`StartContainer`, `RestartContainer`, `PauseContainer`, `UnpauseContainer`, `StopContainer`, `DestroyContainer`, `StartAllContainers`, `RestartAllContainers`, `PauseAllContainers`, `UnpauseAllContainers`, `StopAllContainers`, `PruneContainers`, `DeleteNetwork`, `PruneNetworks`, `DeleteImage`, `PruneImages`, `DeleteVolume`, `PruneVolumes`, `PruneDockerBuilders`, `PruneBuildx`, `PruneSystem`

### SWARM (10)
`RemoveSwarmNodes`, `UpdateSwarmNode`, `RemoveSwarmStacks`, `RemoveSwarmServices`, `CreateSwarmConfig`, `RotateSwarmConfig`, `RemoveSwarmConfigs`, `CreateSwarmSecret`, `RotateSwarmSecret`, `RemoveSwarmSecrets`

### MAINTENANCE (6)
`ClearRepoCache`, `BackupCoreDatabase`, `GlobalAutoUpdate`, `RotateAllServerKeys`, `RotateCoreKeys`, `RotateEncryptionKey`

## Terminal & Streaming Methods (10)
`connect_terminal` (`/ws/terminal`), `execute_terminal`, `execute_terminal_stream` (`/terminal/execute`), `execute_server_terminal`, `execute_container_terminal`, `execute_deployment_terminal`, `execute_stack_service_terminal`, `execute_container_exec`, `execute_deployment_exec`, `execute_stack_exec`

## Auth, SSO, User, WebSocket & Misc Endpoints (`/auth`, `/user`, `/ws`, `/supporter`, `/version`, `/listener`, `/docs`, `/client`)
- `GET /user` (current authenticated user)
- `GET /version` (Core version string)
- `WS /ws/update` (real-time UpdateListItem stream; Jwt/ApiKeys login frame; LOGGED_IN / INVALID_USER)
- `WS /ws/terminal` (interactive PTY binary stream; stdin postfix `0x01`, resize JSON postfix `0xff`)
- `POST /terminal/execute` (unbuffered streaming command execution ending with `__KOMODO_EXIT_CODE:<code>`)
- `/auth/*` (`mogh_auth_client@12.1.0`): `GetLoginOptions`, `LoginLocalUser`, `SignUpLocalUser`, `ExchangeForJwt` (`?token=`), OIDC/GitHub/Google/Custom External Login redirects & callbacks (`/auth/<provider>/login`, `/auth/<provider>/callback`, `/auth/<provider>/link`), `auto_redirect` + `?disableAutoLogin=true`, 2FA TOTP (enroll, confirm, verify, recovery codes, unenroll, admin reset), Passkey WebAuthn (register, login, unenroll), Re-authentication flow (`KOMODO_REAUTHENTICATION_WINDOW_SECONDS`), Password/Username update, `external_skip_2fa`, Unlink local/external login, API Keys & Signing Keys (Ed25519 + Post-Quantum ML-DSA-65), Super-Admin External Login Providers CRUD, Super-Admin Trusted Issuers (Workload Identity) CRUD, Token Exchange (`/auth/token`)
- `/supporter/*` (`mogh_supporter@7.0.0`): Supporter key read & super-admin management
- `/listener/*`: GitHub/GitLab webhook listener proxy
- `/docs`, `/openapi.json`, `/client/*`: OpenAPI documentation & client proxy

## Official UI Route Matrix (42 Routes)
- `/login` — Split Login / Sign Up / SSO / 2FA TOTP / Passkey / `?backto=` / `?disableAutoLogin`
- `/` — Dashboard (Active Resources, Recents vs Tables, Summary cards, Show Stats, Export TOML)
- `/containers` — Global Containers across servers (search, server/tag filters, server-side sort, pagination, batch Docker actions)
- `/terminals` — Global Terminals list, create modal, batch delete
- `/stats` — Global Multi-Server System Stats (current summary bars + Recharts historical CPU/RAM/Disk/Load/Network + server stats table)
- `/schedules` — Global Scheduled Actions & Procedures with inline enable switch
- `/profile` — Current User Profile (Auth security, Password/Username, 2FA TOTP, Passkeys, Linked SSO accounts, Log Out Everywhere, Signing Keys w/ PQ, API Keys, Login Records)
- `/settings` — 9 Tabs (Variables, Tags, Builders, Alerters, Providers [admin], Users & Groups [admin], Login [admin/super-admin], Onboarding Keys [admin], Supporter [super-admin]) + Core Info & Maintenance Executions
- `/settings/login-providers/:id` — External Login Provider detail & CRUD + Login Records
- `/settings/trusted-issuers/:id` — Trusted Issuer (Workload Identity) detail & CRUD + Login Records
- `/users/:id` — User detail (Enable/Disable, Admin toggle, End Sessions, Create Server/Build switches, Member Groups, Service User Signing/API Keys, Base & Specific Permissions, Login Records)
- `/user-groups/:id` — User Group detail (Rename, Delete, Everyone toggle, Member Users add/remove, Base & Specific Permissions)
- `/updates` & `/updates/:id` — Updates history list & Update detail (stage logs, duration, status)
- `/alerts` & `/alerts/:id` — Alerts list & Alert detail (`CloseAlert`)
- `/:type` (11 Resource Types: `servers`, `swarms`, `stacks`, `deployments`, `builds`, `repos`, `procedures`, `actions`, `resource-syncs`, `builders`, `alerters`) — Resource list with search, tags, template filter, update-available filter, server sort, pagination, create modal, batch executions
- `/:type/:id` (11 Resource Detail Pages) — Header, Info, Links, Tags, Description, Copy, Export TOML, Updates, Executions, Tabs & Full Config editor
- `/stacks/:id/service/:service` — Stack Service detail (Inspect, Logs, Executions, Terminal)
- `/servers/:id/container/:container` — Docker Container detail (Inspect, Logs, Terminal, Executions, CreateDeploymentFromContainer)
- `/servers/:id/network/:network` — Docker Network detail (Inspect, Delete)
- `/servers/:id/image/:image` — Docker Image detail (Inspect, History, Containers, Delete)
- `/servers/:id/volume/:volume` — Docker Volume detail (Inspect, Containers, Delete)
- `/swarms/:id/swarm-node/:node` — Swarm Node detail (Inspect, Update availability/role/labels, Tasks, Remove)
- `/swarms/:id/swarm-stack/:stack` — Swarm Stack detail (Services, Tasks, Logs, Remove)
- `/swarms/:id/swarm-service/:service` — Swarm Service detail (Inspect, Tasks, Logs, Remove)
- `/swarms/:id/swarm-task/:task` — Swarm Task detail (Inspect, Logs)
- `/swarms/:id/swarm-config/:config` — Swarm Config detail (Inspect, Edit/Rotate, Services, Tasks, Remove)
- `/swarms/:id/swarm-secret/:secret` — Swarm Secret detail (Inspect, Edit/Rotate, Services, Tasks, Remove)
- `/:type/:id/terminal/:terminal` — Dedicated Server/Deployment Terminal page (xterm.js)
- `/:type/:id/service/:service/terminal/:terminal` — Dedicated Stack Service Terminal page (xterm.js)
- `/:type/:id/container/:container/terminal/:terminal` — Dedicated Container Terminal page (xterm.js)

**Total Verified Core RPCs**: 347 (Read: 146, Write: 119, Execute: 82)
