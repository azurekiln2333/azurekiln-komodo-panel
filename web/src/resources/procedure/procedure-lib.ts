/**
 * The pure helpers behind the Procedure / Action pages.
 *
 * No Vue here, so the rules are unit-testable on their own and can be
 * imported by any component of the two folders. Everything Komodo-shaped
 * uses the vendored `Types`, never a hand written mirror.
 */
import { Types } from "@/api/komodo-client";

/**
 * `Types` is a namespace export (`export * as Types`), so its values are
 * reached through `Types.*` (`Types.FileFormat.KeyValue`); the enum is
 * aliased here so the switches stay short.
 */
const FileFormat = Types.FileFormat;

/** Komodo's `ColorIntention`, as the AzureKiln `StatusBadge` names it. */
export type IntentKind =
  | "Good"
  | "Warning"
  | "Critical"
  | "Neutral"
  | "Unknown"
  | "None";

/* ------------------------------------------------------------------ *
 * State -> intention
 * ------------------------------------------------------------------ */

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

/** The `StatusBadge` tone of an intention. */
export function intentionTone(
  intention: IntentKind,
): "running" | "idle" | "building" | "error" | "warning" | "unknown" {
  switch (intention) {
    case "Good":
      return "running";
    case "Warning":
      return "warning";
    case "Critical":
      return "error";
    case "Unknown":
      return "unknown";
    default:
      return "idle";
  }
}

/* ------------------------------------------------------------------ *
 * Stages
 * ------------------------------------------------------------------ */

/**
 * The executions only an admin may put in a stage: Core refuses a non
 * admin's save listing one of them, and the whole stage set fails.
 */
export const ADMIN_ONLY_STAGE_EXECUTIONS: readonly string[] = [
  "BatchRunProcedure",
  "BatchRunAction",
  "BatchRunBuild",
  "BatchDeploy",
  "BatchDestroyDeployment",
  "BatchCloneRepo",
  "BatchPullRepo",
  "BatchBuildRepo",
  "BatchDeployStack",
  "BatchDeployStackIfChanged",
  "BatchPullStack",
  "BatchDestroyStack",
  "ClearRepoCache",
  "BackupCoreDatabase",
  "GlobalAutoUpdate",
  "RotateAllServerKeys",
  "RotateCoreKeys",
  "RotateEncryptionKey",
];

/**
 * The execution types a user may pick for a stage, given every type the
 * editor knows: never `None`, and for a non admin never one Core
 * refuses.
 */
export function stageExecutionTypes<T extends string>(
  types: readonly T[],
  admin: boolean,
): T[] {
  return types.filter(
    (type) =>
      type !== "None" &&
      (admin || !ADMIN_ONLY_STAGE_EXECUTIONS.includes(type)),
  );
}

/**
 * Whether Core refuses a `SendAlert` stage with `alerters`: empty, it
 * goes to every Alerter taking custom alerts, which only an admin may
 * configure.
 */
export function sendAlertAlertersRequired(
  alerters: string[] | undefined,
  admin: boolean,
): boolean {
  return !admin && !alerters?.length;
}

/* ------------------------------------------------------------------ *
 * Schedules
 * ------------------------------------------------------------------ */

/** Whether the schedule expression is a CRON one (vs English). */
export function scheduleIsCron(fields: {
  schedule_format?: Types.ScheduleFormat;
}): boolean {
  return fields.schedule_format === "Cron";
}

/** The placeholder of the schedule expression input. */
export function schedulePlaceholder(cron: boolean): string {
  return cron ? "0 0 0 ? * SUN" : "Enter English expression";
}

/** The next run of a list item, as a localized string. */
export function fmtNextRun(ts: number | undefined): string | undefined {
  return ts ? new Date(ts).toLocaleString() : undefined;
}

/* ------------------------------------------------------------------ *
 * Action arguments
 * ------------------------------------------------------------------ */

/** The starting text of each `arguments` format. */
export function defaultArguments(format: Types.FileFormat): string {
  switch (format) {
    case FileFormat.KeyValue:
      return "# ARG_NAME = value\n";
    case FileFormat.Toml:
      return '# ARG_NAME = "value"\n';
    case FileFormat.Yaml:
      return "# ARG_NAME: value\n";
    case FileFormat.Json:
      return "{}\n";
    default:
      return "";
  }
}

/** The Monaco language of an `arguments` format. */
export function fileFormatLanguage(format: Types.FileFormat): string {
  switch (format) {
    case FileFormat.Toml:
      return "toml";
    case FileFormat.Yaml:
      return "yaml";
    case FileFormat.Json:
      return "json";
    default:
      return "plaintext";
  }
}

/** `KeyValue` -> `Key Value`, for a format picker. */
export function fmtFileFormat(format: string): string {
  return format
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/^./, (char) => char.toUpperCase());
}

/* ------------------------------------------------------------------ *
 * Logs
 * ------------------------------------------------------------------ */

/**
 * The log stage an Action's script writes to. A run which failed earlier
 * than that (scheduling, setup) has no such log: its errors hold the
 * reason.
 */
export const ACTION_LOG_STAGE = "Execute Action";

/** The log to show as an Action's last run output. */
export function actionRunLog(
  update: Types.Update | undefined,
): Types.Log | undefined {
  return update?.logs.find((log) => log.stage === ACTION_LOG_STAGE);
}

/** The failed stages of a run which never reached its script. */
export function actionRunEarlyErrors(
  update: Types.Update | undefined,
  log: Types.Log | undefined,
): Types.Log[] {
  if (!update || log) return [];
  return update.logs.filter((entry) => !!entry.stderr);
}

/* ------------------------------------------------------------------ *
 * Stage executions
 * ------------------------------------------------------------------ */

/** A new stage, numbered from `next_index`. */
export function newStage(next_index: number): Types.ProcedureStage {
  return {
    name: `Stage ${next_index}`,
    enabled: true,
    executions: [defaultEnabledExecution()],
  };
}

/** A new, empty, enabled execution entry. */
export function defaultEnabledExecution(): Types.EnabledExecution {
  return {
    enabled: true,
    execution: { type: "None", params: {} } as Types.Execution,
  };
}

/** The url segment of each webhook auth style. */
export function webhookIntegrationSegment(
  integration: "Github" | "Gitlab",
): string {
  return integration.toLowerCase();
}
