// When a Stack service / a Deployment page offers the tasks of its
// Swarm service.
//
// No `@/` imports: `node --test` loads this file directly.

/** The Tasks tab as `TabsView` takes it. */
export interface SwarmTasksTab {
  hidden: boolean;
  disabled: boolean;
  /** Why the tab is disabled, when a permission is missing. */
  hint?: string;
}

export const SWARM_TASKS_HINT = "Tasks need Read on the Swarm.";

export function swarmTasksTab({
  onSwarm,
  down = false,
  swarmLevel,
}: {
  /** The page shows a Swarm service (a Swarm Stack's, a Swarm Deployment's). */
  onSwarm: boolean;
  /** Nothing to list yet (eg. a Deployment not deployed). */
  down?: boolean;
  /** The user's permission level on the Swarm (an admin's is Write). */
  swarmLevel: string | undefined;
}): SwarmTasksTab {
  if (!onSwarm) return { hidden: true, disabled: true };
  if (swarmLevel === undefined) return { hidden: false, disabled: true };
  if (swarmLevel === "None") {
    return { hidden: false, disabled: true, hint: SWARM_TASKS_HINT };
  }
  return { hidden: false, disabled: down };
}
