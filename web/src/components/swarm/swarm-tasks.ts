/**
 * Swarm task helpers.
 *
 * Ports `komodo-main/ui/src/lib/swarm-tasks.ts`:
 * the `swarmTasksTab` rule deciding when the Tasks tab is usable.
 */
import { computed, type ComputedRef } from "vue";
import { Types } from "@/api/komodo-client";

export interface SwarmTasksTabState {
  /** Whether the Tasks tab is shown. */
  shown: boolean;
  /** Whether the tab is disabled. */
  disabled: boolean;
  /** Optional disabled reason key. */
  disabledReason?: string;
}

/**
 * The Tasks tab reads `ListSwarmTasks`, which needs Read on the Swarm:
 * a Deployment or Stack whose target is a Swarm needs that separately
 * from its own permission. Without Swarm Read the tab is hidden.
 */
export function swarmTasksTab(input: {
  onSwarm: boolean;
  down?: boolean;
  swarmLevel: Types.PermissionLevel | undefined;
}): SwarmTasksTabState {
  const { onSwarm, down, swarmLevel } = input;
  if (!onSwarm) return { shown: false, disabled: true };
  if (swarmLevel !== undefined && swarmLevel === Types.PermissionLevel.None) {
    return { shown: false, disabled: true };
  }
  return { shown: true, disabled: !!down };
}

/** Convenience composable wrapper for the tab rule. */
export function useSwarmTasksTab(
  getInput: () => { onSwarm: boolean; down?: boolean; swarmLevel: Types.PermissionLevel | undefined },
): ComputedRef<SwarmTasksTabState> {
  return computed(() => swarmTasksTab(getInput()));
}
