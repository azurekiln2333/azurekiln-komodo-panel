// Shared helpers for the panel's Vue 3 pages and components.

import { Types } from "@/api/komodo-client";
import type { UsableResource } from "./targets.ts";
import { usableResourcePath } from "./targets.ts";

export const EXECUTION_ACTION_STATE_REQUERY_MS = 500;

export function versionIsNone(version?: Types.Version) {
  if (!version) return true;
  return version.major === 0 && version.minor === 0 && version.patch === 0;
}

export function levelToNumber(level: Types.PermissionLevel | undefined) {
  switch (level) {
    case undefined:
      return 0;
    case Types.PermissionLevel.None:
      return 0;
    case Types.PermissionLevel.Read:
      return 1;
    case Types.PermissionLevel.Execute:
      return 2;
    case Types.PermissionLevel.Write:
      return 3;
  }
}

/** A comparator sorting permission levels from None up to Write. */
export function levelSortingFn(
  a: Types.PermissionLevel | undefined,
  b: Types.PermissionLevel | undefined,
) {
  const dif = levelToNumber(a) - levelToNumber(b);
  return dif === 0 ? 0 : dif / Math.abs(dif);
}

export function hasMinimumPermissions(
  permission: Types.PermissionLevelAndSpecifics | undefined,
  greater_than: Types.PermissionLevel,
  specific?: Types.SpecificPermission[],
) {
  if (!permission) return false;
  if (levelToNumber(permission.level) < levelToNumber(greater_than))
    return false;
  if (!specific) return true;
  for (const s of specific) {
    if (!permission.specific.includes(s)) {
      return false;
    }
  }
  return true;
}

/**
 * Whether the search term is shorthand for a resource type keyword,
 * eg. term 'cont' matches keyword 'containers'. Requires at least 3
 * characters so short terms like 'on' are still used to search by name.
 */
export function termMatchesTypeKeyword(keyword: string, term: string) {
  return term.length >= 3 && keyword.startsWith(term);
}

/** The execute / param key of a resource (`sync` for `ResourceSync`). */
export function usableResourceExecuteKey(resource: UsableResource) {
  if (resource === "ResourceSync") return "sync";
  return `${resource.toLowerCase()}`;
}

/** The `Get<Type>` params of a resource, eg. `{ server: id }`. */
export function usableResourceGetParams(
  type: UsableResource,
  id: string,
): Extract<Types.ReadRequest, { type: `Get${UsableResource}` }>["params"] {
  switch (type) {
    case "Server":
      return { server: id };
    case "Swarm":
      return { swarm: id };
    case "Stack":
      return { stack: id };
    case "Deployment":
      return { deployment: id };
    case "Build":
      return { build: id };
    case "Repo":
      return { repo: id };
    case "Procedure":
      return { procedure: id };
    case "Action":
      return { action: id };
    case "Builder":
      return { builder: id };
    case "Alerter":
      return { alerter: id };
    case "ResourceSync":
      return { sync: id };
  }
}

/**
 * The `ListUpdates` query leaving out the no-op Updates: the runs which
 * found nothing to do. `null` matches the Updates from before `no_op`
 * existed.
 */
export const NOT_NO_OP_QUERY = { no_op: { $in: [false, null] } };

export function getUpdateQuery(
  target: Types.ResourceTarget,
  buildId?: string,
) {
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

export function resourceTargetFromTerminalTarget(
  target: Types.TerminalTarget,
): Types.ResourceTarget {
  switch (target.type) {
    case "Server":
      return { type: "Server", id: target.params.server! };
    case "Container":
      return { type: "Server", id: target.params.server };
    case "Stack":
      return { type: "Stack", id: target.params.stack };
    case "Deployment":
      return { type: "Deployment", id: target.params.deployment };
  }
}

export function listsEqual(a: string[], b: string[]) {
  for (const aa of a) if (!b.includes(aa)) return false;
  for (const bb of b) if (!a.includes(bb)) return false;
  return true;
}

/**
 * Vue 3 selection state helper: turn a `RowSelectionState`-like record
 * (or updater) into the list of selected keys.
 */
export function selectedKeys(
  state:
    | Record<string, boolean>
    | ((previous: Record<string, boolean>) => Record<string, boolean>),
  previous: Record<string, boolean>,
): string[] {
  const next = typeof state === "function" ? state(previous) : state;
  return Object.entries(next)
    .filter(([, picked]) => picked)
    .map(([key]) => key);
}

export function parseVersion(version: string): Types.Version {
  const [major, minor, patch] = version
    .replaceAll("v", "")
    .split(".")
    .map(Number);
  return { major, minor, patch };
}

/** Crumb linking to the list page for a resource type, eg. `Servers` -> /servers */
export function resourceTypeCrumb(type: UsableResource) {
  const name = type === "ResourceSync" ? "Resource Sync" : type;
  return { label: `${name}s`, to: `/${usableResourcePath(type)}` };
}

/**
 * Whether the user can log in with a password, either as a Local user
 * or through a password linked to a user from a login provider. The
 * password (hash) itself is always sanitized away by Core.
 */
export function userPasswordSet(user: Types.User) {
  if (user.config.type === "Local" && user.config.data.password) {
    return true;
  }
  const linked = user.linked_logins?.Local;
  return linked?.type === "Local" && !!linked.data.password;
}

/**
 * The users avatar from their primary login provider, falling back to
 * any other linked provider with one. Matches `User::avatar` in Core.
 */
export function userAvatar(user: Types.User | undefined) {
  if (!user) return undefined;
  const logins = user.external_logins ?? [];
  const config = user.config;
  const primary =
    config.type === "External"
      ? logins.find((login) => login.provider_id === config.data.provider_id)
      : undefined;
  return (
    primary?.avatar_url || logins.find((login) => login.avatar_url)?.avatar_url
  );
}

/** Running, or Unhealthy (running, but failing its healthcheck). */
export function deploymentIsUp(state?: Types.DeploymentState) {
  return (
    state === Types.DeploymentState.Running ||
    state === Types.DeploymentState.Unhealthy
  );
}

/** Running, or Unhealthy (containers failing healthchecks, mixed, or missing). */
export function stackIsUp(state?: Types.StackState) {
  return (
    state === Types.StackState.Running || state === Types.StackState.Unhealthy
  );
}

/** Sorts by a string key. */
export function sortByName<T>(items: T[], name: (item: T) => string) {
  return [...items].sort((a, b) => name(a).localeCompare(name(b)));
}

/** A stable id for a list row (name, or `_id.$oid`). */
export function rowId(item: { _id?: { $oid?: string }; name?: string }) {
  return item.name ?? item._id?.$oid ?? "";
}
