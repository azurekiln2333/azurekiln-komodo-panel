// Intention mappings for Komodo states (replaces Mantine's ColourIntention
// with a plain string union the UI kit styles on its own).

import { Types } from "@/api/komodo-client";

export type ColorIntention =
  | "None"
  | "Neutral"
  | "Good"
  | "Warning"
  | "Critical"
  | "Unknown";

export function swarmStateIntention(state?: Types.SwarmState): ColorIntention {
  switch (state) {
    case Types.SwarmState.Healthy:
      return "Good";
    case Types.SwarmState.Unhealthy:
      return "Critical";
    case Types.SwarmState.Down:
      return "Neutral";
    case Types.SwarmState.Unknown:
    case undefined:
      return "None";
  }
  return "None";
}

export function swarmNodeStateIntention(
  state?: Types.NodeState,
): ColorIntention {
  switch (state) {
    case Types.NodeState.READY:
      return "Good";
    case Types.NodeState.DOWN:
    case Types.NodeState.DISCONNECTED:
      return "Critical";
    case Types.NodeState.UNKNOWN:
      return "Neutral";
    case undefined:
      return "None";
  }
  return "None";
}

export function swarmNodeAvailabilityIntention(
  state?: Types.NodeSpecAvailabilityEnum,
): ColorIntention {
  switch (state) {
    case Types.NodeSpecAvailabilityEnum.ACTIVE:
      return "Good";
    case Types.NodeSpecAvailabilityEnum.DRAIN:
      return "Warning";
    case Types.NodeSpecAvailabilityEnum.PAUSE:
      return "Critical";
    case Types.NodeSpecAvailabilityEnum.EMPTY:
      return "Neutral";
    case undefined:
      return "None";
  }
  return "None";
}

export function swarmNodeRoleIntention(
  state?: Types.NodeSpecRoleEnum,
): ColorIntention {
  switch (state) {
    case Types.NodeSpecRoleEnum.MANAGER:
      return "Good";
    case Types.NodeSpecRoleEnum.WORKER:
      return "Neutral";
    case Types.NodeSpecRoleEnum.EMPTY:
      return "None";
    case undefined:
      return "None";
  }
  return "None";
}

export function swarmTaskStateIntention(
  state?: Types.TaskState,
  desired?: Types.TaskState,
): ColorIntention {
  if (desired === Types.TaskState.RUNNING) {
    return state === Types.TaskState.RUNNING ? "Good" : "Critical";
  }
  if (desired === Types.TaskState.SHUTDOWN) {
    return state === Types.TaskState.SHUTDOWN ? "Neutral" : "Warning";
  }
  return "Unknown";
}

export function serverStateIntention(state?: Types.ServerState): ColorIntention {
  switch (state) {
    case Types.ServerState.Ok:
      return "Good";
    case Types.ServerState.NotOk:
      return "Critical";
    case Types.ServerState.Disabled:
      return "Neutral";
    case undefined:
      return "None";
  }
  return "None";
}

export function stackStateIntention(state?: Types.StackState): ColorIntention {
  switch (state) {
    case Types.StackState.Running:
      return "Good";
    case Types.StackState.Unhealthy:
    case Types.StackState.Deploying:
    case Types.StackState.Restarting:
      return "Warning";
    case Types.StackState.Down:
    case Types.StackState.Dead:
      return "Critical";
    case Types.StackState.Paused:
    case Types.StackState.Stopped:
    case Types.StackState.Created:
    case Types.StackState.Removing:
    case Types.StackState.Unknown:
      return "Neutral";
    case undefined:
      return "None";
  }
  return "None";
}

export function deploymentStateIntention(
  state?: Types.DeploymentState,
): ColorIntention {
  switch (state) {
    case Types.DeploymentState.Running:
      return "Good";
    case Types.DeploymentState.Unhealthy:
    case Types.DeploymentState.Deploying:
    case Types.DeploymentState.Restarting:
      return "Warning";
    case Types.DeploymentState.Dead:
    case Types.DeploymentState.Exited:
    case Types.DeploymentState.Stopping:
      return "Critical";
    case Types.DeploymentState.Created:
    case Types.DeploymentState.Removing:
    case Types.DeploymentState.Paused:
    case Types.DeploymentState.NotDeployed:
    case Types.DeploymentState.Unknown:
      return "Neutral";
    case undefined:
      return "None";
  }
  return "None";
}

/** Running, but failing its healthcheck. */
export function isContainerUnhealthy(
  state: Types.ContainerStateStatusEnum | undefined,
  health?: Types.HealthStatusEnum,
): boolean {
  return (
    state === Types.ContainerStateStatusEnum.Running &&
    health === Types.HealthStatusEnum.Unhealthy
  );
}

export function containerStateIntention(
  state?: Types.ContainerStateStatusEnum,
  health?: Types.HealthStatusEnum,
): ColorIntention {
  if (isContainerUnhealthy(state, health)) return "Critical";
  switch (state) {
    case Types.ContainerStateStatusEnum.Running:
      return "Good";
    case Types.ContainerStateStatusEnum.Paused:
    case Types.ContainerStateStatusEnum.Restarting:
      return "Warning";
    case Types.ContainerStateStatusEnum.Exited:
    case Types.ContainerStateStatusEnum.Dead:
    case Types.ContainerStateStatusEnum.Removing:
      return "Critical";
    case Types.ContainerStateStatusEnum.Created:
    case Types.ContainerStateStatusEnum.Stopping:
      return "Neutral";
    case Types.ContainerStateStatusEnum.Empty:
    case undefined:
      return "None";
  }
  return "None";
}

export function buildStateIntention(status?: Types.BuildState): ColorIntention {
  switch (status) {
    case Types.BuildState.Ok:
      return "Good";
    case Types.BuildState.Failed:
      return "Critical";
    case Types.BuildState.Building:
      return "Warning";
    case Types.BuildState.Unknown:
      return "Neutral";
    case undefined:
      return "None";
  }
  return "None";
}

export function repoStateIntention(state?: Types.RepoState): ColorIntention {
  switch (state) {
    case Types.RepoState.Ok:
      return "Good";
    case Types.RepoState.Failed:
      return "Critical";
    case Types.RepoState.Cloning:
    case Types.RepoState.Pulling:
    case Types.RepoState.Building:
      return "Warning";
    case Types.RepoState.Unknown:
      return "Neutral";
    case undefined:
      return "None";
  }
  return "None";
}

export function procedureStateIntention(
  status?: Types.ProcedureState,
): ColorIntention {
  switch (status) {
    case Types.ProcedureState.Ok:
      return "Good";
    case Types.ProcedureState.Failed:
      return "Critical";
    case Types.ProcedureState.Running:
      return "Warning";
    case Types.ProcedureState.Unknown:
      return "Neutral";
    case undefined:
      return "None";
  }
  return "None";
}

export function actionStateIntention(
  status?: Types.ActionState,
): ColorIntention {
  switch (status) {
    case Types.ActionState.Ok:
      return "Good";
    case Types.ActionState.Failed:
      return "Critical";
    case Types.ActionState.Running:
      return "Warning";
    case Types.ActionState.Unknown:
      return "Neutral";
    case undefined:
      return "None";
  }
  return "None";
}

export function resourceSyncStateIntention(
  status?: Types.ResourceSyncState,
): ColorIntention {
  switch (status) {
    case Types.ResourceSyncState.Ok:
      return "Good";
    case Types.ResourceSyncState.Failed:
      return "Critical";
    case Types.ResourceSyncState.Pending:
    case Types.ResourceSyncState.Syncing:
      return "Warning";
    case Types.ResourceSyncState.Unknown:
      return "Neutral";
    case undefined:
      return "None";
  }
  return "None";
}

export function alertLevelIntention(
  level?: Types.SeverityLevel,
): ColorIntention {
  switch (level) {
    case Types.SeverityLevel.Ok:
      return "Good";
    case Types.SeverityLevel.Warning:
      return "Warning";
    case Types.SeverityLevel.Critical:
      return "Critical";
    case undefined:
      return "None";
  }
  return "None";
}

export function diffTypeIntention(type?: Types.DiffData["type"]): ColorIntention {
  switch (type) {
    case "Create":
      return "Good";
    case "Delete":
      return "Critical";
    case "Update":
      return "Warning";
    case undefined:
      return "None";
  }
  return "None";
}

const TAG_COLORS: Record<string, string> = {
  LightSlate: "#cfd8dc",
  Slate: "#90a4ae",
  DarkSlate: "#455a64",
  LightRed: "#ef9a9a",
  Red: "#e53935",
  DarkRed: "#b71c1c",
  LightOrange: "#ffab91",
  Orange: "#fb8c00",
  DarkOrange: "#e65100",
  LightAmber: "#ffd54f",
  Amber: "#ffb300",
  DarkAmber: "#ff8f00",
  LightYellow: "#fff176",
  Yellow: "#fdd835",
  DarkYellow: "#f9a825",
  LightLime: "#dce775",
  Lime: "#c0ca33",
  DarkLime: "#9e9d24",
  LightGreen: "#a5d6a7",
  Green: "#43a047",
  DarkGreen: "#2e7d32",
  LightEmerald: "#80cbc4",
  Emerald: "#00897b",
  DarkEmerald: "#00695c",
  LightTeal: "#80deea",
  Teal: "#00838f",
  DarkTeal: "#006064",
  LightCyan: "#81d4fa",
  Cyan: "#039be5",
  DarkCyan: "#0277bd",
  LightBlue: "#90caf9",
  Blue: "#1e88e5",
  DarkBlue: "#1565c0",
  LightIndigo: "#9fa8da",
  Indigo: "#3949ab",
  DarkIndigo: "#283593",
  LightViolet: "#b39ddb",
  Violet: "#7e57c2",
  DarkViolet: "#5e35b1",
  LightPurple: "#ce93d8",
  Purple: "#8e24aa",
  DarkPurple: "#6a1b9a",
  LightPink: "#f48fb1",
  Pink: "#d81b60",
  DarkPink: "#ad1457",
  LightBrown: "#bcaaa4",
  Brown: "#8d6e63",
  DarkBrown: "#5d4037",
};

/** The solid fill of a tag colour (for pills & swatches). */
export function tagColor(color?: Types.TagColor | string): string {
  if (!color) return "#546e7a";
  return TAG_COLORS[color] ?? "#546e7a";
}
