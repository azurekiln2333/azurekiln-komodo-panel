/**
 * Shared helpers for the Build / Repo / Procedure / Action resources.
 *
 * Pure functions only (no Vue, no reactivity) so they are cheap to unit
 * test and safe to import from any of the four resource folders. The
 * Komodo types are always the vendored ones — never a hand-written
 * mirror — so a Core upgrade that changes a shape is a compile error.
 */
import type { Types } from "@/api/komodo-client";

/** Komodo's `ColorIntention`, as the AzureKiln `StatusBadge` names it. */
export type IntentKind =
  | "Good"
  | "Warning"
  | "Critical"
  | "Neutral"
  | "Unknown"
  | "None";

/* ------------------------------------------------------------------ *
 * State -> intention (port of komodo-main/ui/src/lib/color.ts)
 * ------------------------------------------------------------------ */

export function buildStateIntention(state?: Types.BuildState): IntentKind {
  switch (state) {
    case undefined:
      return "None";
    case "Unknown":
      return "Unknown";
    case "Ok":
      return "Good";
    case "Building":
      return "Warning";
    case "Failed":
      return "Critical";
    default:
      return "None";
  }
}

export function repoStateIntention(state?: Types.RepoState): IntentKind {
  switch (state) {
    case undefined:
      return "None";
    case "Unknown":
      return "Unknown";
    case "Ok":
      return "Good";
    case "Cloning":
    case "Pulling":
    case "Building":
      return "Warning";
    case "Failed":
      return "Critical";
    default:
      return "None";
  }
}

export function procedureStateIntention(
  state?: Types.ProcedureState,
): IntentKind {
  switch (state) {
    case undefined:
      return "None";
    case "Unknown":
      return "Unknown";
    case "Ok":
      return "Good";
    case "Running":
      return "Warning";
    case "Failed":
      return "Critical";
    default:
      return "None";
  }
}

export function actionStateIntention(state?: Types.ActionState): IntentKind {
  switch (state) {
    case undefined:
      return "None";
    case "Unknown":
      return "Unknown";
    case "Ok":
      return "Good";
    case "Running":
      return "Warning";
    case "Failed":
      return "Critical";
    default:
      return "None";
  }
}

/* ------------------------------------------------------------------ *
 * Formatting
 * ------------------------------------------------------------------ */

/** `0.0.0` fallback for a missing version (Komodo's `fmtVersion`). */
export function fmtVersion(version?: Types.Version | string): string {
  if (version === undefined) return "0.0.0";
  if (typeof version === "string") return version;
  return `${version.major}.${version.minor}.${version.patch}`;
}

/**
 * Parses a typed version field. Core accepts both the object and the
 * `x.y.z` string form, so the field keeps exactly what was typed
 * (`"1."` stays `"1."`) and only the saved value is parsed.
 */
export function parseVersion(version: string): Types.Version {
  const [major, minor, patch] = version
    .replaceAll("v", "")
    .split(".")
    .map((part) => {
      const value = Number(part);
      return Number.isFinite(value) ? value : 0;
    });
  return { major: major ?? 0, minor: minor ?? 0, patch: patch ?? 0 };
}

/** The `major.minor.patch` display of a possibly-typed version field. */
export function versionInputValue(version?: Types.Version | string): string {
  if (version === undefined) return "";
  if (typeof version === "string") return version;
  return `${version.major}.${version.minor}.${version.patch}`;
}

/** `foo_bar_baz` -> `Foo Bar Baz` (mogh_ui's `fmtSnakeCaseToUpperSpaceCase`). */
export function fmtSnakeCaseToUpperSpaceCase(value: string): string {
  return value
    .split(/[_-]/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

/** `RunProcedure` -> `Run Procedure` (mogh_ui's `fmtUpperCamelcase`). */
export function fmtUpperCamelcase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .trim();
}

/** `RunBuild` -> `run-build` (DOM ids, draft keys, test names). */
export function kebabCase(value: string): string {
  return fmtUpperCamelcase(value).toLowerCase().replaceAll(" ", "-");
}

/** Human duration between two Update timestamps, eg. `1.4s` / `2m 7s`. */
export function fmtDuration(startTs?: number, endTs?: number): string {
  if (!startTs) return "";
  const end = endTs || Date.now();
  const ms = Math.max(0, end - startTs);
  const seconds = Math.floor(ms / 1000);
  if (seconds < 60) return `${(ms / 1000).toFixed(seconds < 10 ? 1 : 0)}s`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes < 60) return `${minutes}m ${rest}s`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

/** Localized timestamp, falling back to a localized "never" label. */
export function fmtTimestamp(ts: number | undefined, never: string): string {
  if (!ts) return never;
  return new Date(ts).toLocaleString();
}

/* ------------------------------------------------------------------ *
 * Updates
 * ------------------------------------------------------------------ */

/** The `ListUpdates` target query of one resource. */
export function getUpdateQuery(target: Types.ResourceTarget) {
  return {
    "target.type": target.type,
    "target.id": target.id,
  };
}

/** The `ListUpdates` query of the runs of a resource (one operation). */
export function getRunUpdateQuery(
  target: Types.ResourceTarget,
  operation: Types.Operation,
) {
  return { ...getUpdateQuery(target), operation };
}

/** The `<Type>SortBy` keys Core accepts, per resource list table. */
export const SORT_KEYS = {
  Build: ["Name", "Source", "State"],
  Repo: ["Name", "Repo", "Branch", "State"],
  Procedure: ["Name", "State", "NextRun"],
  Action: ["Name", "State", "NextRun"],
} as const;

/** The `List<Type>s` name of a resource, for the generic tables. */
export function listRequestName(type: keyof typeof SORT_KEYS) {
  return `List${type}s` as const;
}

/** The starting dockerfile of a UI-defined Build. */
export const DEFAULT_BUILD_DOCKERFILE_CONTENTS = `## Add your dockerfile here
FROM debian:stable-slim
RUN echo 'Hello Komodo'
`;

/** The source of a Build's files: UI, host, or a git repo. */
export type BuildMode = "ui" | "host" | "git" | undefined;

/**
 * Derives a Build's source mode. A partially edited config reads the
 * pending `update` first so switching modes is immediate.
 */
export function getBuildMode(
  update: Partial<Types.BuildConfig>,
  config: Types.BuildConfig,
): BuildMode {
  if (update.files_on_host ?? config.files_on_host) return "host";
  const repo = update.repo ?? config.repo;
  const linkedRepo = update.linked_repo ?? config.linked_repo;
  if (repo || linkedRepo) return "git";
  if (update.dockerfile ?? config.dockerfile) return "ui";
  return undefined;
}

/* ------------------------------------------------------------------ *
 * i18n
 * ------------------------------------------------------------------ */

/**
 * Every string these four resources render goes through `t()`. The three
 * locale dictionaries are owned by another slice, so this map carries the
 * English source text for each key: `useResourceT()` shows the dictionary
 * value when the key exists and this text when it does not yet, which
 * keeps the UI readable instead of printing raw dotted keys.
 *
 * Keep the key names flat and namespaced (`resources.build.config.*`) so
 * the dictionaries can list them without nesting rules.
 */
export const TEXT = {
  // shared
  "resources.common.save": "Save",
  "resources.common.saving": "Saving…",
  "resources.common.reset": "Reset",
  "resources.common.cancel": "Cancel",
  "resources.common.confirm": "Confirm",
  "resources.common.remove": "Remove",
  "resources.common.add": "Add",
  "resources.common.close": "Close",
  "resources.common.enabled": "Enabled",
  "resources.common.disabled": "Disabled",
  "resources.common.optional": "Optional",
  "resources.common.loading": "Loading…",
  "resources.common.none": "None",
  "resources.common.unknown": "Unknown",
  "resources.common.never": "Never",
  "resources.common.name": "Name",
  "resources.common.state": "State",
  "resources.common.tags": "Tags",
  "resources.common.actions": "Actions",
  "resources.common.description": "Description",
  "resources.common.links": "Links",
  "resources.common.addLink": "Add Link",
  "resources.common.webhook": "Webhook",
  "resources.common.webhooks": "Webhooks",
  "resources.common.webhookEnabled": "Enable webhook",
  "resources.common.webhookSecret": "Webhook secret",
  "resources.common.unsavedChanges": "Unsaved changes",
  "resources.common.noChanges": "No changes to save",
  "resources.common.discardChanges": "Discard changes",
  "resources.common.readOnly": "You have read-only access to this resource.",
  "resources.common.empty": "Nothing here yet",
  "resources.common.failedToSave": "Failed to save",
  "resources.common.saved": "Saved",
  "resources.common.duration": "Duration",
  "resources.common.status": "Status",
  "resources.common.operation": "Operation",
  "resources.common.operator": "Operator",
  "resources.common.started": "Started",
  "resources.common.finished": "Finished",
  "resources.common.schedule": "Schedule",
  "resources.common.failureAlert": "Send an alert when this resource fails",
  "resources.common.refresh": "Refresh",
  "resources.common.ranAt": "Ran at",
  "resources.common.notScheduled": "Not Scheduled",
  "resources.common.nextRun": "Next run",
  "resources.common.scheduleError": "Schedule Error",
  "resources.common.stage": "Stage",
  "resources.common.stdout": "stdout",
  "resources.common.stderr": "stderr",
  "resources.common.command": "command",
  "resources.common.logs": "Logs",
  "resources.common.noLogs": "No logs recorded",
  "resources.common.confirmByName":
    "Type the name to confirm: {name}",
  "resources.common.nameMismatch": "The name does not match",

  // build
  "resources.build.title": "Builds",
  "resources.build.one": "Build",
  "resources.build.description": "Build container images.",
  "resources.build.tabs.config": "Config",
  "resources.build.tabs.info": "Info",
  "resources.build.tabs.versions": "Versions",
  "resources.build.tabs.stats": "Stats",
  "resources.build.tabs.deployments": "Deployments",
  "resources.build.table.source": "Source",
  "resources.build.table.version": "Version",
  "resources.build.builder": "Builder",
  "resources.build.selectBuilder": "Select Builder",
  "resources.build.builderDescription": "Select the Builder to build with.",
  "resources.build.version": "Version",
  "resources.build.versionDescription":
    "Version the image with major.minor.patch. It can be interpolated using [[$VERSION]].",
  "resources.build.autoIncrementVersion": "Auto increment version",
  "resources.build.autoIncrementVersionDescription":
    "Automatically increment the patch number on every build.",
  "resources.build.chooseMode": "Choose Mode",
  "resources.build.chooseModeDescription":
    "Will the dockerfile contents be defined in UI, stored on the server, or pulled from a git repo?",
  "resources.build.mode.ui": "UI Defined",
  "resources.build.mode.host": "Files On Server",
  "resources.build.mode.git": "Git Repo",
  "resources.build.source": "Source",
  "resources.build.dockerfile": "Dockerfile",
  "resources.build.dockerfileDescription":
    "Manage the dockerfile contents here.",
  "resources.build.files": "Files",
  "resources.build.buildPath": "Build Path",
  "resources.build.buildPathHostDescription":
    "Set the working directory when running the 'docker build' command. Can be absolute path, or relative to $PERIPHERY_BUILD_DIR.",
  "resources.build.buildPathRepoDescription":
    "The directory to run 'docker build', relative to the root of the repo.",
  "resources.build.dockerfilePath": "Dockerfile Path",
  "resources.build.dockerfilePathDescription":
    "The path to the dockerfile, relative to the build path.",
  "resources.build.registry": "Image Registry",
  "resources.build.registryDescription":
    "Configure where the built image is pushed.",
  "resources.build.addRegistry": "Add Registry",
  "resources.build.tagging": "Tagging",
  "resources.build.imageName": "Image Name",
  "resources.build.imageNameDescription":
    "Push the image under a different name",
  "resources.build.imageNamePlaceholder": "Custom image name",
  "resources.build.imageTag": "Image Tag",
  "resources.build.imageTagDescription":
    "Push a custom tag, plus postfix the other tags.",
  "resources.build.imageTagPlaceholder": "Custom image tag",
  "resources.build.includeLatestTag": "Include latest tag",
  "resources.build.includeVersionTags": "Include version tags",
  "resources.build.includeCommitTag": "Include commit tag",
  "resources.build.useBuildx": "Use buildx",
  "resources.build.useBuildxDescription":
    "Build with 'docker buildx build' instead of 'docker build'.",
  "resources.build.preBuild": "Pre Build",
  "resources.build.preBuildDescription":
    "Execute a shell command before running docker build. The 'path' is relative to the root of the repo.",
  "resources.build.buildArgs": "Build Args",
  "resources.build.buildArgsDescription":
    "Pass build args to 'docker build'. These can be used in the Dockerfile via ARG, and are visible in the final image.",
  "resources.build.secretArgs": "Secret Args",
  "resources.build.secretArgsDescription":
    "Pass secrets to 'docker build'. These values remain hidden in the final image by using docker secret mounts.",
  "resources.build.labels": "Labels",
  "resources.build.labelsDescription": "Attach --labels to image.",
  "resources.build.extraArgs": "Extra Args",
  "resources.build.extraArgsDescription": "Pass extra arguments to 'docker build'.",
  "resources.build.addExtraArg": "Add Extra Arg",
  "resources.build.cloneBranch": "Branch",
  "resources.build.cloneBranchDescription":
    "Select a custom branch, or default to 'main'.",
  "resources.build.repo": "Repo",
  "resources.build.repoDescription":
    "The repo path on the provider. {namespace}/{repo_name}",
  "resources.build.commit": "Commit Hash",
  "resources.build.commitDescription":
    "Optional. Switch to a specific commit hash after cloning the branch.",
  "resources.build.selectRepo": "Select Repo",
  "resources.build.selectRepoDescription":
    "Select an existing Repo to attach, or configure the repo below.",
  "resources.build.gitProvider": "Git Provider",
  "resources.build.account": "Account",
  "resources.build.accountDescription":
    "Select the account used to log in to the provider",
  "resources.build.webhookDescription":
    "Copy the webhook given here, and configure your {integration}-style repo provider to send webhooks to Komodo",
  "resources.build.webhookBranchRequired":
    "Must configure Branch before webhooks will work.",
  "resources.build.configureBranch": "Configure Branch",
  "resources.build.info.file": "File",
  "resources.build.info.builtDockerfile": "Built dockerfile",
  "resources.build.info.sameFile":
    "The last successful build used the file above.",
  "resources.build.info.lastSuccessful":
    "The dockerfile of the last successful build.",
  "resources.build.info.lastBuildLogs": "Last Build Logs",
  "resources.build.info.noRemote":
    "There is no dockerfile on the server or in the repo to show: this build defines its dockerfile in the config.",
  "resources.build.info.write": "Write contents",
  "resources.build.info.initFile": "Create the Dockerfile",
  "resources.build.info.remoteError": "Failed to read the dockerfile",
  "resources.build.info.written": "Contents written.",
  "resources.build.info.writeFailed": "Failed to write contents.",
  "resources.build.versions.title": "Build Versions",
  "resources.build.versions.version": "Version",
  "resources.build.versions.builtAt": "Built at",
  "resources.build.versions.empty": "This build has no recorded versions yet.",
  "resources.build.stats.title": "Build Metrics",
  "resources.build.stats.totalTime": "Total build time",
  "resources.build.stats.totalCount": "Total builds",
  "resources.build.stats.page": "Page {page}",
  "resources.build.stats.older": "Older",
  "resources.build.stats.newer": "Newer",
  "resources.build.stats.day": "Day",
  "resources.build.stats.count": "Builds",
  "resources.build.stats.empty": "No build metrics recorded yet.",
  "resources.build.deployments.title": "Deployments using this Build",
  "resources.build.deployments.empty":
    "No Deployments use this Build yet.",
  "resources.build.executions.run": "Build",
  "resources.build.executions.cancel": "Cancel Build",
  "resources.build.executions.refresh": "Refresh source file",
  "resources.build.executions.refreshed": "Refreshed source file contents",
  "resources.build.building": "Building",

  // repo
  "resources.repo.title": "Repos",
  "resources.repo.one": "Repo",
  "resources.repo.description": "Configure git repositories.",
  "resources.repo.tabs.config": "Config",
  "resources.repo.tabs.resources": "Resources",
  "resources.repo.table.repo": "Repo",
  "resources.repo.table.branch": "Branch",
  "resources.repo.server": "Server",
  "resources.repo.selectServer": "Select Server",
  "resources.repo.serverDescription": "Select the Server to clone on. Optional.",
  "resources.repo.builder": "Builder",
  "resources.repo.selectBuilder": "Select Builder",
  "resources.repo.builderDescription":
    "Select the Builder to build with. Optional.",
  "resources.repo.source": "Source",
  "resources.repo.gitProvider": "Git Provider",
  "resources.repo.account": "Account",
  "resources.repo.accountDescription":
    "Select the account used to log in to the provider",
  "resources.repo.repo": "Repo",
  "resources.repo.repoDescription":
    "The repo path on the provider. {namespace}/{repo_name}",
  "resources.repo.repoPlaceholder": "Enter repo",
  "resources.repo.branch": "Branch",
  "resources.repo.branchDescription":
    "Select a custom branch, or default to 'main'.",
  "resources.repo.branchPlaceholder": "Enter branch",
  "resources.repo.commit": "Commit Hash",
  "resources.repo.commitDescription":
    "Optional. Switch to a specific commit hash after cloning the branch.",
  "resources.repo.path": "Clone Path",
  "resources.repo.pathDescription":
    "Explicitly specify the folder on the host to clone the repo in.",
  "resources.repo.pathDescriptionRelative":
    "A relative path is taken relative to the Periphery repo directory.",
  "resources.repo.pathPlaceholder": "/clone/path/on/host",
  "resources.repo.environment": "Environment",
  "resources.repo.environmentDescription":
    "Write these variables to a .env-formatted file at the specified path before on_clone / on_pull are run.",
  "resources.repo.envFilePath": "Env File Path",
  "resources.repo.envFilePathDescription":
    "The path to write the file to, relative to the root of the repo.",
  "resources.repo.onClone": "On Clone",
  "resources.repo.onCloneDescription":
    "Execute a shell command after cloning the repo. The given Cwd is relative to repo root.",
  "resources.repo.onPull": "On Pull",
  "resources.repo.onPullDescription":
    "Execute a shell command after pulling the repo. The given Cwd is relative to repo root.",
  "resources.repo.webhookDescription":
    "Copy the webhook given here, and configure your {integration}-style repo provider to send webhooks to Komodo",
  "resources.repo.webhookBranchRequired":
    "Must configure Branch before webhooks will work.",
  "resources.repo.configureBranch": "Configure Branch",
  "resources.repo.webhookPull": "Webhook URL - Pull",
  "resources.repo.webhookClone": "Webhook URL - Clone",
  "resources.repo.webhookBuild": "Webhook URL - Build",
  "resources.repo.webhookBuilder": "Auth style",
  "resources.repo.webhookIdOrName": "Resource Id or Name?",
  "resources.repo.resources.stacks": "Stacks",
  "resources.repo.resources.builds": "Builds",
  "resources.repo.resources.syncs": "Resource Syncs",
  "resources.repo.resources.empty":
    "No Builds, Stacks or Resource Syncs reference this Repo yet.",
  "resources.repo.executions.clone": "Clone",
  "resources.repo.executions.reclone": "Reclone",
  "resources.repo.executions.pull": "Pull",
  "resources.repo.executions.build": "Build",
  "resources.repo.executions.cancel": "Cancel Build",
  "resources.repo.executions.refresh": "Refresh source file",
  "resources.repo.executions.refreshed": "Refreshed source file contents",

  // procedure
  "resources.procedure.title": "Procedures",
  "resources.procedure.one": "Procedure",
  "resources.procedure.description": "Orchestrate multiple Komodo executions.",
  "resources.procedure.table.nextRun": "Next Run",
  "resources.procedure.stages": "Stages",
  "resources.procedure.stagesDescription":
    "The executions in a stage are all run in parallel. The stages themselves are run sequentially.",
  "resources.procedure.addStage": "Add Stage",
  "resources.procedure.removeStage": "Remove stage",
  "resources.procedure.stageName": "Stage name",
  "resources.procedure.stageEnabled": "Stage enabled",
  "resources.procedure.stageMenu": "Stage menu",
  "resources.procedure.moveUp": "Move Up",
  "resources.procedure.moveDown": "Move Down",
  "resources.procedure.insertAbove": "Insert Above",
  "resources.procedure.insertBelow": "Insert Below",
  "resources.procedure.executions": "Executions",
  "resources.procedure.execution": "Execution",
  "resources.procedure.target": "Target",
  "resources.procedure.addRemove": "Add / Remove",
  "resources.procedure.addExecution": "Add Execution",
  "resources.procedure.addExecBelow": "Add an execution below",
  "resources.procedure.removeExec": "Remove this execution",
  "resources.procedure.noStages":
    "This Procedure has no stages yet. Add one to get started.",
  "resources.procedure.stageOne": "Stage {index}",
  "resources.procedure.alert": "Alert",
  "resources.procedure.scheduleDescription":
    "Configure the Procedure to run at defined times using English or CRON.",
  "resources.procedure.webhookDescription":
    "Copy the webhook given here, and configure your {integration}-style repo provider to send webhooks to Komodo",
  "resources.procedure.executions.run": "Run Procedure",
  "resources.procedure.executions.cancel": "Cancel Run",
  "resources.procedure.executions.confirmRun": "Run",
  "resources.procedure.stageCount": "{count} Stage",
  "resources.procedure.stageCountPlural": "{count} Stages",
  "resources.procedure.editor.args": "Action Arguments (JSON)",
  "resources.procedure.editor.argsButton": "Arguments",
  "resources.procedure.editor.paramsJson": "Edit Params (JSON)",
  "resources.procedure.editor.viewParamsJson": "View Params (JSON)",
  "resources.procedure.editor.paramsJsonNote":
    "There is no dedicated editor for this execution here, its params are shown as JSON.",
  "resources.procedure.editor.invalidJson": "Invalid JSON: {error}",
  "resources.procedure.editor.mustBeObject": "This must be a JSON object",
  "resources.procedure.editor.update": "Update",
  "resources.procedure.editor.matchResources": "Match {noun}",
  "resources.procedure.editor.matchTags": "Match Tags",
  "resources.procedure.editor.patternDefault":
    "# Match {noun} by name, id, wildcard, or \\regex\\.",
  "resources.procedure.editor.allServices": "All services",
  "resources.procedure.editor.services": "Services",
  "resources.procedure.editor.configure": "Configure",
  "resources.procedure.editor.runStackService": "Run Stack Service",
  "resources.procedure.editor.stack": "Stack",
  "resources.procedure.editor.service": "Service",
  "resources.procedure.editor.command": "Command",
  "resources.procedure.editor.commandPlaceholder": "Enter command (Optional)",
  "resources.procedure.editor.commandHelp":
    "Split into arguments like a shell does, but nothing is expanded.",
  "resources.procedure.editor.arguments": "Arguments:",
  "resources.procedure.editor.workdir": "Working Directory",
  "resources.procedure.editor.workdirPlaceholder": "/work/dir (Optional)",
  "resources.procedure.editor.user": "User",
  "resources.procedure.editor.userPlaceholder": "uid:gid or user (Optional)",
  "resources.procedure.editor.entrypoint": "Entrypoint",
  "resources.procedure.editor.entrypointPlaceholder":
    "Custom entrypoint (Optional)",
  "resources.procedure.editor.extraEnv": "Extra Env",
  "resources.procedure.editor.extraEnvHelp":
    "One KEY=value per line, the value as written (quotes included).",
  "resources.procedure.editor.options": "Options",
  "resources.procedure.editor.noTty": "No TTY",
  "resources.procedure.editor.noDeps": "No Dependencies",
  "resources.procedure.editor.detach": "Detach",
  "resources.procedure.editor.servicePorts": "Service Ports",
  "resources.procedure.editor.pullImage": "Pull Image",
  "resources.procedure.editor.skipRedeploy": "Skip redeploy",
  "resources.procedure.editor.force": "Force",
  "resources.procedure.editor.alertLevel": "Alert level",
  "resources.procedure.editor.alertMessage": "Alert message",
  "resources.procedure.editor.alertDetails": "Alert details",
  "resources.procedure.editor.details": "Details",
  "resources.procedure.editor.alerters": "Alerters to send to",
  "resources.procedure.editor.sleepMs": "Duration in milliseconds",
  "resources.procedure.editor.required": "Required",
  "resources.procedure.editor.selectOne": "Select one",
  "resources.procedure.execution.none": "None",

  // action
  "resources.action.title": "Actions",
  "resources.action.one": "Action",
  "resources.action.description": "Custom scripts using the Komodo client.",
  "resources.action.table.nextRun": "Next Run",
  "resources.action.file": "Action File",
  "resources.action.fileDescription": "Manage the action file contents here.",
  "resources.action.docs": "Docs",
  "resources.action.arguments": "Arguments",
  "resources.action.argumentsDescription":
    "Manage the action file default arguments.",
  "resources.action.selectFormat": "Select format",
  "resources.action.scheduleDescription":
    "Configure the Action to run at defined times using English or CRON.",
  "resources.action.alert": "Alert",
  "resources.action.startup": "Startup",
  "resources.action.runAtStartup": "Run on Startup",
  "resources.action.runAtStartupDescription":
    "Run this action on completion of startup of Komodo Core",
  "resources.action.reload": "Reload",
  "resources.action.reloadDeps": "Reload Dependencies",
  "resources.action.reloadDepsDescription":
    "Whether deno will be instructed to reload all dependencies. This can usually be kept disabled outside of development.",
  "resources.action.webhookDescription":
    "Copy the webhook given here, and configure your {integration}-style repo provider to send webhooks to Komodo",
  "resources.action.executions.run": "Run Action",
  "resources.action.executions.cancel": "Cancel Run",
  "resources.action.lastRun": "Last run",
  "resources.action.lastRunInProgress":
    "A run is in progress: its output shows here when it ends.",
  "resources.action.lastRunNone": "Last run: no output",
  "resources.action.lastRunFailedEarly": "Last run failed before running:",
  "resources.action.neverRun": "Never run",
  "resources.action.runValues": "Run Values",
  "resources.action.secrets": "Secrets",
  "resources.action.variables": "Variables",
  "resources.action.showAll": "Show All",
} as const;

export type ResourceTextKey = keyof typeof TEXT;

/**
 * The `t` of these resources: the locale dictionary when it has the key,
 * else the English source text above, else the key itself.
 */
export function makeResourceT(
  t: (key: string, params?: Record<string, string | number>) => string,
) {
  return (key: ResourceTextKey | string, params?: Record<string, string | number>) => {
    const translated = t(key, params);
    let value = translated && translated !== key ? translated : (TEXT as Record<string, string>)[key] ?? key;
    if (params) {
      for (const [name, param] of Object.entries(params)) {
        value = value.replaceAll(`{${name}}`, String(param));
      }
    }
    return value;
  };
}

export type ResourceT = ReturnType<typeof makeResourceT>;
