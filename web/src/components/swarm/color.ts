/**
 * Swarm state colour intentions.
 *
 * These mirror `komodo-main/ui/src/lib/color.ts` (`swarmStateIntention`,
 * `swarmNodeStateIntention`, `swarmTaskStateIntention`,
 * `swarmNodeRoleIntention`, `swarmNodeAvailabilityIntention`) so every
 * Swarm view maps Docker states to the same AzureKiln StatusBadge intent.
 *
 * StatusBadge accepts intent names: "Good" | "Warning" | "Critical" | "Unknown" | "Neutral".
 */
import { Types } from "@/api/komodo-client";

export type SwarmColorIntention = "Good" | "Warning" | "Critical" | "Unknown" | "Neutral";

export function swarmStateIntention(state: Types.SwarmState | string | undefined): SwarmColorIntention {
  switch (state) {
    case Types.SwarmState.Healthy:
      return "Good";
    case Types.SwarmState.Unhealthy:
      return "Warning";
    case Types.SwarmState.Down:
      return "Critical";
    default:
      return "Unknown";
  }
}

export function swarmNodeStateIntention(state: Types.NodeState | string | undefined): SwarmColorIntention {
  switch (state) {
    case Types.NodeState.READY:
      return "Good";
    case Types.NodeState.DISCONNECTED:
      return "Warning";
    case Types.NodeState.DOWN:
      return "Critical";
    default:
      return "Unknown";
  }
}

export function swarmNodeRoleIntention(role: Types.NodeSpecRoleEnum | string | undefined): SwarmColorIntention {
  switch (role) {
    case Types.NodeSpecRoleEnum.MANAGER:
      return "Good";
    case Types.NodeSpecRoleEnum.WORKER:
      return "Neutral";
    default:
      return "Unknown";
  }
}

export function swarmNodeAvailabilityIntention(
  availability: Types.NodeSpecAvailabilityEnum | string | undefined,
): SwarmColorIntention {
  switch (availability) {
    case Types.NodeSpecAvailabilityEnum.ACTIVE:
      return "Good";
    case Types.NodeSpecAvailabilityEnum.PAUSE:
      return "Warning";
    case Types.NodeSpecAvailabilityEnum.DRAIN:
      return "Critical";
    default:
      return "Unknown";
  }
}

/**
 * Swarm task intention combines both the reported State and the DesiredState:
 * a task that reached its desired state is Good, a failed/rejected task is
 * Critical, other transitions are Warning, and everything else is Unknown.
 */
export function swarmTaskStateIntention(
  state: Types.TaskState | string | undefined,
  desiredState: Types.TaskState | string | undefined,
): SwarmColorIntention {
  if (state === undefined) return "Unknown";
  if (state === Types.TaskState.FAILED || state === Types.TaskState.REJECTED) {
    return "Critical";
  }
  if (state === Types.TaskState.REMOVE || state === Types.TaskState.ORPHANED) {
    return "Warning";
  }
  if (state === Types.TaskState.COMPLETE && desiredState === Types.TaskState.COMPLETE) {
    return "Good";
  }
  if (state === desiredState) {
    return "Good";
  }
  if (
    state === Types.TaskState.SHUTDOWN ||
    state === Types.TaskState.NEW ||
    state === Types.TaskState.ALLOCATED ||
    state === Types.TaskState.PENDING ||
    state === Types.TaskState.ASSIGNED ||
    state === Types.TaskState.ACCEPTED ||
    state === Types.TaskState.PREPARING ||
    state === Types.TaskState.READY ||
    state === Types.TaskState.STARTING ||
    state === Types.TaskState.RUNNING
  ) {
    return state === Types.TaskState.SHUTDOWN ? "Warning" : "Good";
  }
  return "Warning";
}

/**
 * State of a Swarm config or secret: in use by at least one service is
 * Good, otherwise it is flagged as Critical (the original UI shows a red
 * Unused badge).
 */
export function swarmInUseIntention(inUse: boolean | undefined): SwarmColorIntention {
  return inUse ? "Good" : "Critical";
}

/** Avatar/icon colour to use for an intention. */
export function swarmIntentionColor(intention: SwarmColorIntention): string {
  switch (intention) {
    case "Good":
      return "var(--ok)";
    case "Warning":
      return "var(--warn)";
    case "Critical":
      return "var(--danger)";
    case "Neutral":
      return "var(--muted)";
    default:
      return "var(--faint)";
  }
}
