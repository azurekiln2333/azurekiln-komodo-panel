import { Types } from "@/api/komodo-client";

/**
 * Re-exported so the permission screens and the alert filters read the
 * `?type=` param through one helper (the implementation lives in
 * `@/lib/targets`, next to the resource-type table it validates against).
 */
export { resourceTypeParam } from "@/lib/targets";

/** `{ _id: { $oid } }` -> string, or undefined. */
export function oidOf(item: { _id?: Types.MongoId } | undefined): string | undefined {
  return item?._id?.$oid;
}

/**
 * The rows of a `DataTable`, whose cell slots hand rows back as plain
 * records: the typed array is erased at the boundary once, here.
 */
export function asRows<T>(items: readonly T[] | undefined): Array<Record<string, unknown>> {
  return (items ?? []) as unknown as Array<Record<string, unknown>>;
}

/** A typed row back out of a `DataTable` cell slot's record. */
export function asRow<T>(row: Record<string, unknown>): T {
  return row as unknown as T;
}

/** Case-insensitive multi-term split filter used across settings tables. */
export function filterBySplit<T>(
  items: T[] | undefined,
  search: string,
  text: (item: T) => string | undefined,
): T[] {
  const terms = search
    .toLowerCase()
    .split(" ")
    .map((term) => term.trim())
    .filter((term) => term.length > 0);
  if (!items) return [];
  if (terms.length === 0) return items;
  return items.filter((item) => {
    const value = (text(item) ?? "").toLowerCase();
    return terms.every((term) => value.includes(term));
  });
}

/** Upper-camel display for enum values (`LightGreen` -> `Light Green`). */
export function fmtUpperCamelcase(value: string | undefined): string {
  if (!value) return "";
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
    .replace(/^./, (c) => c.toUpperCase());
}

/** Snake_case enum -> "Upper Space Case". */
export function fmtSnakeCaseToUpperSpaceCase(value: string): string {
  return value
    .split("_")
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");
}

/** Version display: `(0,0,0)` -> "Latest", else `v1.2.3`. */
export function fmtVersion(version: Types.Version | undefined): string {
  if (!version) return "...";
  if (version.major === 0 && version.minor === 0 && version.patch === 0) {
    return "Latest";
  }
  return `v${version.major}.${version.minor}.${version.patch}`;
}

export function versionIsNone(version: Types.Version | undefined): boolean {
  if (!version) return true;
  return version.major === 0 && version.minor === 0 && version.patch === 0;
}

/** Localized date with minutes, without exotic ICU locales. */
export function fmtDateWithMinutes(date: Date | number): string {
  const value = typeof date === "number" ? new Date(date) : date;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())} ${pad(
    value.getHours(),
  )}:${pad(value.getMinutes())}`;
}

/** Localized date without time. */
export function fmtDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Human readable duration between two unix-ms timestamps. */
export function fmtDuration(startMs: number, endMs: number): string {
  let ms = Math.max(0, endMs - startMs);
  if (ms < 1000) return `${ms}ms`;
  const seconds = Math.floor(ms / 1000);
  ms = ms % 1000;
  if (seconds < 60) return `${seconds}s ${ms}ms`;
  const minutes = Math.floor(seconds / 60);
  const remSeconds = seconds % 60;
  if (minutes < 60) return `${minutes}m ${remSeconds}s`;
  const hours = Math.floor(minutes / 60);
  const remMinutes = minutes % 60;
  return `${hours}h ${remMinutes}m`;
}

export function levelToNumber(level: Types.PermissionLevel | undefined): number {
  switch (level) {
    case Types.PermissionLevel.Read:
      return 1;
    case Types.PermissionLevel.Execute:
      return 2;
    case Types.PermissionLevel.Write:
      return 3;
    case Types.PermissionLevel.None:
    case undefined:
    default:
      return 0;
  }
}

export function levelSortingFn(
  a: Types.PermissionLevel | undefined,
  b: Types.PermissionLevel | undefined,
): number {
  const diff = levelToNumber(a) - levelToNumber(b);
  return diff === 0 ? 0 : diff / Math.abs(diff);
}

export function listsEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  for (const aa of a) {
    if (!b.includes(aa)) return false;
  }
  return true;
}

/** Nothing-to-do updates are left out of the lists. */
export const NOT_NO_OP_QUERY = { no_op: { $in: [false, null] } };

export function getUpdateQuery(
  target: Types.ResourceTarget,
  buildId?: string,
): Record<string, unknown> {
  if (buildId) {
    return {
      $or: [
        { "target.type": target.type, "target.id": target.id },
        {
          "target.type": "Build",
          "target.id": buildId,
          operation: {
            $in: [Types.Operation.RunBuild, Types.Operation.CancelBuild],
          },
        },
      ],
    };
  }
  return { "target.type": target.type, "target.id": target.id };
}

/** The resource types which can be a filter value (`Server`, ...). */
export const RESOURCE_TARGETS = [
  "Server",
  "Swarm",
  "Stack",
  "Deployment",
  "Build",
  "Repo",
  "Procedure",
  "Action",
  "Builder",
  "Alerter",
  "ResourceSync",
] as const;

export function isResourceType(type: string | null | undefined): boolean {
  return !!type && (RESOURCE_TARGETS as readonly string[]).includes(type);
}

/** Which target types each Operation belongs to (Updates filter). */
export const OPERATION_TARGETS: Record<string, string> = {
  None: "System",
  CreateSwarm: "Swarm",
  UpdateSwarm: "Swarm",
  RenameSwarm: "Swarm",
  DeleteSwarm: "Swarm",
  RemoveSwarmNodes: "Swarm",
  UpdateSwarmNode: "Swarm",
  RemoveSwarmStacks: "Swarm",
  RemoveSwarmServices: "Swarm",
  CreateSwarmConfig: "Swarm",
  RotateSwarmConfig: "Swarm",
  RemoveSwarmConfigs: "Swarm",
  CreateSwarmSecret: "Swarm",
  RotateSwarmSecret: "Swarm",
  RemoveSwarmSecrets: "Swarm",
  CreateServer: "Server",
  UpdateServer: "Server",
  UpdateServerKey: "Server",
  DeleteServer: "Server",
  RenameServer: "Server",
  StartContainer: "Server",
  RestartContainer: "Server",
  PauseContainer: "Server",
  UnpauseContainer: "Server",
  StopContainer: "Server",
  DestroyContainer: "Server",
  StartAllContainers: "Server",
  RestartAllContainers: "Server",
  PauseAllContainers: "Server",
  UnpauseAllContainers: "Server",
  StopAllContainers: "Server",
  PruneContainers: "Server",
  CreateNetwork: "Server",
  DeleteNetwork: "Server",
  PruneNetworks: "Server",
  DeleteImage: "Server",
  PruneImages: "Server",
  DeleteVolume: "Server",
  PruneVolumes: "Server",
  PruneDockerBuilders: "Server",
  PruneBuildx: "Server",
  PruneSystem: "Server",
  CreateStack: "Stack",
  UpdateStack: "Stack",
  RenameStack: "Stack",
  DeleteStack: "Stack",
  WriteStackContents: "Stack",
  RefreshStackCache: "Stack",
  PullStack: "Stack",
  DeployStack: "Stack",
  CancelStackDeploy: "Stack",
  StartStack: "Stack",
  RestartStack: "Stack",
  PauseStack: "Stack",
  UnpauseStack: "Stack",
  StopStack: "Stack",
  DestroyStack: "Stack",
  RunStackService: "Stack",
  CheckStackForUpdate: "Stack",
  DeployStackService: "Stack",
  PullStackService: "Stack",
  StartStackService: "Stack",
  RestartStackService: "Stack",
  PauseStackService: "Stack",
  UnpauseStackService: "Stack",
  StopStackService: "Stack",
  DestroyStackService: "Stack",
  CreateDeployment: "Deployment",
  UpdateDeployment: "Deployment",
  RenameDeployment: "Deployment",
  DeleteDeployment: "Deployment",
  Deploy: "Deployment",
  CancelDeploy: "Deployment",
  PullDeployment: "Deployment",
  StartDeployment: "Deployment",
  RestartDeployment: "Deployment",
  PauseDeployment: "Deployment",
  UnpauseDeployment: "Deployment",
  StopDeployment: "Deployment",
  DestroyDeployment: "Deployment",
  CheckDeploymentForUpdate: "Deployment",
  CreateBuild: "Build",
  UpdateBuild: "Build",
  RenameBuild: "Build",
  DeleteBuild: "Build",
  RunBuild: "Build",
  CancelBuild: "Build",
  WriteDockerfile: "Build",
  CreateRepo: "Repo",
  UpdateRepo: "Repo",
  RenameRepo: "Repo",
  DeleteRepo: "Repo",
  CloneRepo: "Repo",
  PullRepo: "Repo",
  BuildRepo: "Repo",
  CancelRepoBuild: "Repo",
  CreateProcedure: "Procedure",
  UpdateProcedure: "Procedure",
  RenameProcedure: "Procedure",
  DeleteProcedure: "Procedure",
  RunProcedure: "Procedure",
  CancelProcedure: "Procedure",
  CreateAction: "Action",
  UpdateAction: "Action",
  RenameAction: "Action",
  DeleteAction: "Action",
  RunAction: "Action",
  CancelAction: "Action",
  CreateResourceSync: "ResourceSync",
  UpdateResourceSync: "ResourceSync",
  RenameResourceSync: "ResourceSync",
  DeleteResourceSync: "ResourceSync",
  WriteSyncContents: "ResourceSync",
  CommitSync: "ResourceSync",
  RunSync: "ResourceSync",
  CreateBuilder: "Builder",
  UpdateBuilder: "Builder",
  RenameBuilder: "Builder",
  DeleteBuilder: "Builder",
  CreateAlerter: "Alerter",
  UpdateAlerter: "Alerter",
  RenameAlerter: "Alerter",
  DeleteAlerter: "Alerter",
  TestAlerter: "Alerter",
  SendAlert: "System",
  ClearRepoCache: "System",
  BackupCoreDatabase: "System",
  GlobalAutoUpdate: "System",
  RotateAllServerKeys: "System",
  RotateCoreKeys: "System",
  RotateEncryptionKey: "System",
  CreateVariable: "System",
  UpdateVariableValue: "System",
  UpdateVariableIsSecret: "System",
  DeleteVariable: "System",
  CreateGitProviderAccount: "System",
  UpdateGitProviderAccount: "System",
  DeleteGitProviderAccount: "System",
  CreateDockerRegistryAccount: "System",
  UpdateDockerRegistryAccount: "System",
  DeleteDockerRegistryAccount: "System",
  CreateLoginProvider: "System",
  UpdateLoginProvider: "System",
  DeleteLoginProvider: "System",
  CreateTrustedIssuer: "System",
  UpdateTrustedIssuer: "System",
  DeleteTrustedIssuer: "System",
  CreateImageRegistryAccount: "System",
  UpdateImageRegistryAccount: "System",
  DeleteImageRegistryAccount: "System",
};

export function operationsOf(type: string | undefined): string[] {
  return Object.keys(OPERATION_TARGETS).filter(
    (operation) =>
      operation !== "None" &&
      (type === undefined || OPERATION_TARGETS[operation] === type),
  );
}

/** Each alert type by the target types it applies to (Alerts filter). */
export const ALERT_TYPE_TARGETS: Record<string, readonly string[]> = {
  None: [],
  Test: ["Alerter"],
  ServerVersionMismatch: ["Server"],
  ServerUnreachable: ["Server"],
  ServerDockerUnavailable: ["Server"],
  ServerCpu: ["Server"],
  ServerMem: ["Server"],
  ServerDisk: ["Server"],
  SwarmUnhealthy: ["Swarm"],
  StackStateChange: ["Stack"],
  StackUnhealthy: ["Stack"],
  StackImageUpdateAvailable: ["Stack"],
  StackAutoUpdated: ["Stack"],
  ContainerStateChange: ["Deployment"],
  ContainerUnhealthy: ["Deployment"],
  DeploymentImageUpdateAvailable: ["Deployment"],
  DeploymentAutoUpdated: ["Deployment"],
  ScheduleRun: ["Action", "Procedure"],
  BuildFailed: ["Build"],
  ResourceSyncPendingUpdates: ["ResourceSync"],
  RepoBuildFailed: ["Repo"],
  ActionFailed: ["Action"],
  ProcedureFailed: ["Procedure"],
  AwsBuilderTerminationFailed: ["System"],
  Custom: ["System"],
};

export function alertTypesOf(type: string | undefined): string[] {
  return Object.keys(ALERT_TYPE_TARGETS).filter(
    (alertType) =>
      alertType !== "None" &&
      (type === undefined || ALERT_TYPE_TARGETS[alertType].includes(type)),
  );
}

/** Resolve a resourceTarget into a route path for ResourceLink. */
export function usableResourcePath(type: string): string {
  if (type === "ResourceSync") return "resource-syncs";
  return `${type.toLowerCase()}s`;
}
