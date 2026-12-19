# Child PRD: Ops & Workloads Pages (Dashboard, Servers, Docker, Terminals, Stats, Stacks, Deployments, Swarm)

## Scope & Owned Files

- **Pi-1 slice**: `web/src/pages/dashboard/*`, `web/src/pages/containers/*`, `web/src/pages/docker/*`, `web/src/pages/stats/*`, `web/src/pages/terminals/*`, `web/src/components/docker/*`, `web/src/components/terminal/*`, `web/src/resources/server/*`
- **Pi-2 slice**: `web/src/pages/stack-service/*`, `web/src/pages/swarm/*`, `web/src/components/swarm/*`, `web/src/resources/stack/*`, `web/src/resources/deployment/*`, `web/src/resources/swarm/*`

## Requirements (100% Parity with `komodo-main/ui`)

1. **Dashboard (`/`)**: Active Resources live banner (`ListActiveResources`), Recents vs Tables mode toggle, Summary cards (`Get*Summary` + `GetContainersSummary`), Server Show Stats toggle, Export TOML modal, No-Resources onboarding empty state.
2. **Global Containers (`/containers`)**: `ListAllContainers` with server multi-filter, tag filter, debounced search, server-side sorting, pagination, page-scoped row selection, batch Docker executions (Start/Restart/Pause/Unpause/Stop/Destroy).
3. **Global Stats (`/stats`)**: `ListServers` sorted by Load/CPU/Memory/Disk/Network, aggregated CPU/RAM/Disk StatBars, Recharts multi-server Historical line charts (`GetHistoricalServerStats` up to 8 servers, granularity selector), Server Stats table.
4. **Terminals (`/terminals` & 3 dedicated terminal routes)**: `ListTerminals`, `CreateTerminal` modal (Server/Container/Stack/Deployment targets), `DeleteTerminal`, `BatchDeleteAllTerminals`, and full interactive `xterm.js` WebSocket terminal (`/ws/terminal`, binary `0x01` stdin + `0xff` resize, light/dark theme sync, fit addon, reconnect & clear controls).
5. **Server Resource (`/servers`, `/servers/:id`) & Docker Sub-pages**:
   - Server tabs: Config (address, region, public key confirm/rotate `UpdateServerPublicKey`/`RotateServerKeys`, thresholds, pruning, maintenance windows), Resources (Stacks/Deployments/Repos), Docker (Containers, Images, Networks, Volumes + `CreateNetwork` + Prune actions: `PruneContainers`, `PruneNetworks`, `PruneImages`, `PruneVolumes`, `PruneDockerBuilders`, `PruneBuildx`, `PruneSystem`), Stats (SystemInfo, PeripheryInfo, Current CPU/RAM/Disk/Load/Network, Historical charts, Disks, Processes), Terminals, Alerts, Updates.
   - Server Executions: `StartAllContainers`, `RestartAllContainers`, `PauseAllContainers`, `UnpauseAllContainers`, `StopAllContainers`.
   - Docker Detail pages: Container (`/servers/:id/container/:container` — Inspect, Logs w/ search, Terminal, Executions, `CreateDeploymentFromContainer`), Image (`InspectImage`, `ListImageHistory`, Containers, `DeleteImage`), Network (`InspectNetwork`, `DeleteNetwork`), Volume (`InspectVolume`, Containers, `DeleteVolume`).
6. **Stack Resource (`/stacks`, `/stacks/:id`, `/stacks/:id/service/:service`)**:
   - Full Stack tabs: Info (Monaco editor for compose/additional files w/ `WriteStackFileContents`, `RefreshStackCache`), Services (`ListStackServices`, service actions, `RunStackService`), Logs (`GetStackLog`/`SearchStackLog`), Config (DeployTarget Server/Swarm, LinkedRepo, FileSource, Env, ExtraArgs w/ `ListCommonStackExtraArgs` & `ListCommonStackBuildExtraArgs`, AutoPull, Webhook), Executions (`DeployStack`, `DeployStackIfChanged`, `PullStack`, `StartStack`, `RestartStack`, `PauseStack`, `UnpauseStack`, `StopStack`, `DestroyStack`, `CancelStackDeploy`, `CheckStackForUpdate` + Batch actions).
   - StackService sub-page: Inspect (`InspectStackContainer`/`InspectStackSwarmService`/`InspectStackSwarmInfo`), Logs, Terminal, Executions.
7. **Deployment Resource (`/deployments`, `/deployments/:id`)**:
   - Tabs: Log (`GetDeploymentLog`/`SearchDeploymentLog`), Inspect (`InspectDeploymentContainer`/`InspectDeploymentSwarmService`), Stats (`GetDeploymentStats`), Terminal, Tasks (Swarm), Config (DeployTarget, Image/Build version selector, Network, Ports, Volumes, Env, Labels, ExtraArgs w/ `ListCommonDeploymentExtraArgs`, Restart, Termination, AutoUpdate, Webhook), Executions (`Deploy`, `PullDeployment`, `StartDeployment`, `RestartDeployment`, `PauseDeployment`, `UnpauseDeployment`, `StopDeployment`, `DestroyDeployment`, `CancelDeploy`, `CheckDeploymentForUpdate` + Batch actions).
8. **Swarm Resource (`/swarms`, `/swarms/:id`, and ALL 6 Swarm Sub-pages)**:
   - Swarm tabs: Nodes (`ListSwarmNodes`, `InspectSwarmNode`, `UpdateSwarmNode`, `RemoveSwarmNodes`), Join Commands (`InspectSwarm`), Stacks (`ListSwarmStacks`, `InspectSwarmStack`, `RemoveSwarmStacks`), Services (`ListSwarmServices`, `InspectSwarmService`, `GetSwarmServiceLog`, `SearchSwarmServiceLog`, `RemoveSwarmServices`), Tasks (`ListSwarmTasks`, `InspectSwarmTask`), Configs (`ListSwarmConfigs`, `InspectSwarmConfig`, `CreateSwarmConfig`, `RotateSwarmConfig`, `RemoveSwarmConfigs`), Secrets (`ListSwarmSecrets`, `InspectSwarmSecret`, `CreateSwarmSecret`, `RotateSwarmSecret`, `RemoveSwarmSecrets`), Resources (Stacks/Deployments), Networks (`ListSwarmNetworks`), Config.
   - All 6 dedicated Swarm sub-pages: `SwarmNodePage`, `SwarmStackPage`, `SwarmServicePage`, `SwarmTaskPage`, `SwarmConfigPage`, `SwarmSecretPage`.

## Acceptance Criteria

- [ ] Every Read/Write/Execute RPC for Dashboard, Server, Docker, Terminal, Stack, Deployment, and Swarm is wired and reachable in UI.
- [ ] All strings translated in `zh-CN`, `zh-TW`, and `en`.
