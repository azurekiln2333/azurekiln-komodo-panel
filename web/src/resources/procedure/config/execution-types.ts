/**
 * The execution types a Procedure stage may hold, and their starting
 * params. Mirrors `komodo-main/ui/src/resources/procedure/config/executions.tsx`
 * (`PROCEDURE_EXECUTIONS`) minus the types a stage never holds (`None` is
 * offered separately, and `Cancel*` / Swarm / Test ones are not editable
 * here).
 *
 * Each entry's `params` is the object a newly picked execution of that
 * type starts with: Core validates the whole stage, so an execution with
 * empty required fields would fail the save.
 */
import type { Types } from "@/api/komodo-client";

export type ExecutionType = Types.Execution["type"];

/** Every execution type the editor can put in a stage. */
export const PROCEDURE_EXECUTION_TYPES: ExecutionType[] = [
  // Procedure
  "RunProcedure",
  "BatchRunProcedure",
  // Action
  "RunAction",
  "BatchRunAction",
  // Build
  "RunBuild",
  "BatchRunBuild",
  "CancelBuild",
  // Deployment
  "Deploy",
  "BatchDeploy",
  "CancelDeploy",
  "PullDeployment",
  "StartDeployment",
  "RestartDeployment",
  "PauseDeployment",
  "UnpauseDeployment",
  "StopDeployment",
  "DestroyDeployment",
  "BatchDestroyDeployment",
  // Stack
  "DeployStack",
  "BatchDeployStack",
  "DeployStackIfChanged",
  "BatchDeployStackIfChanged",
  "CancelStackDeploy",
  "PullStack",
  "BatchPullStack",
  "StartStack",
  "RestartStack",
  "PauseStack",
  "UnpauseStack",
  "StopStack",
  "DestroyStack",
  "BatchDestroyStack",
  "RunStackService",
  // Repo
  "CloneRepo",
  "BatchCloneRepo",
  "PullRepo",
  "BatchPullRepo",
  "BuildRepo",
  "BatchBuildRepo",
  "CancelRepoBuild",
  // Server / container
  "StartContainer",
  "RestartContainer",
  "PauseContainer",
  "UnpauseContainer",
  "StopContainer",
  "DestroyContainer",
  "StartAllContainers",
  "RestartAllContainers",
  "PauseAllContainers",
  "UnpauseAllContainers",
  "StopAllContainers",
  "PruneContainers",
  "PruneNetworks",
  "PruneImages",
  "PruneVolumes",
  "PruneDockerBuilders",
  "PruneBuildx",
  "PruneSystem",
  // Resource sync
  "RunSync",
  "CommitSync",
  // Core maintenance
  "ClearRepoCache",
  "BackupCoreDatabase",
  "GlobalAutoUpdate",
  "RotateAllServerKeys",
  "RotateCoreKeys",
  "RotateEncryptionKey",
  // Misc
  "SendAlert",
  "Sleep",
];

/** The params of each execution type, as a newly picked one starts. */
export const PROCEDURE_EXECUTION_PARAMS: Partial<
  Record<ExecutionType, Record<string, unknown>>
> = {
  RunProcedure: { procedure: "" },
  BatchRunProcedure: { pattern: "", tags: [] },
  RunAction: { action: "", args: {} },
  BatchRunAction: { pattern: "", tags: [] },
  RunBuild: { build: "" },
  BatchRunBuild: { pattern: "", tags: [] },
  CancelBuild: { build: "" },
  Deploy: { deployment: "" },
  BatchDeploy: { pattern: "", tags: [] },
  CancelDeploy: { deployment: "" },
  PullDeployment: { deployment: "" },
  StartDeployment: { deployment: "" },
  RestartDeployment: { deployment: "" },
  PauseDeployment: { deployment: "" },
  UnpauseDeployment: { deployment: "" },
  StopDeployment: { deployment: "" },
  DestroyDeployment: { deployment: "" },
  BatchDestroyDeployment: { pattern: "", tags: [] },
  DeployStack: { stack: "", services: [] },
  BatchDeployStack: { pattern: "", tags: [] },
  DeployStackIfChanged: { stack: "" },
  BatchDeployStackIfChanged: { pattern: "", tags: [] },
  CancelStackDeploy: { stack: "" },
  PullStack: { stack: "", services: [] },
  BatchPullStack: { pattern: "", tags: [] },
  StartStack: { stack: "", services: [] },
  RestartStack: { stack: "", services: [] },
  PauseStack: { stack: "", services: [] },
  UnpauseStack: { stack: "", services: [] },
  StopStack: { stack: "", services: [] },
  DestroyStack: { stack: "", services: [] },
  BatchDestroyStack: { pattern: "", tags: [] },
  RunStackService: {
    stack: "",
    service: "",
    command: undefined,
    no_tty: undefined,
    no_deps: undefined,
    detach: undefined,
    service_ports: undefined,
    env: undefined,
    workdir: undefined,
    user: undefined,
    entrypoint: undefined,
    pull: undefined,
  },
  CloneRepo: { repo: "" },
  BatchCloneRepo: { pattern: "", tags: [] },
  PullRepo: { repo: "" },
  BatchPullRepo: { pattern: "", tags: [] },
  BuildRepo: { repo: "" },
  BatchBuildRepo: { pattern: "", tags: [] },
  CancelRepoBuild: { repo: "" },
  StartContainer: { server: "", container: "" },
  RestartContainer: { server: "", container: "" },
  PauseContainer: { server: "", container: "" },
  UnpauseContainer: { server: "", container: "" },
  StopContainer: { server: "", container: "" },
  DestroyContainer: { server: "", container: "" },
  StartAllContainers: { server: "" },
  RestartAllContainers: { server: "" },
  PauseAllContainers: { server: "" },
  UnpauseAllContainers: { server: "" },
  StopAllContainers: { server: "" },
  PruneContainers: { server: "" },
  PruneNetworks: { server: "" },
  PruneImages: { server: "" },
  PruneVolumes: { server: "" },
  PruneDockerBuilders: { server: "" },
  PruneBuildx: { server: "" },
  PruneSystem: { server: "" },
  RunSync: { sync: "" },
  CommitSync: { sync: "" },
  ClearRepoCache: {},
  BackupCoreDatabase: {},
  GlobalAutoUpdate: { skip_auto_update: false },
  RotateAllServerKeys: {},
  RotateCoreKeys: {},
  RotateEncryptionKey: {},
  SendAlert: { level: "Ok", message: "", details: "", alerters: [] },
  Sleep: { duration_ms: 0 },
};

/** The params an execution of `type` starts with (empty when unknown). */
export function defaultExecutionParams(
  type: ExecutionType,
): Record<string, unknown> {
  return { ...(PROCEDURE_EXECUTION_PARAMS[type] ?? {}) };
}
