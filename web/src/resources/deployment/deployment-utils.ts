/**
 * Deployment helper utilities.
 *
 * Ports the piece of `komodo-main/ui/src/lib/utils.ts` used by the Deployment
 * executions: `deploymentIsUp` (container mode: running / restarting /
 * unhealthy; Swarm mode: running / unhealthy / exited when tasks run).
 */
import { Types } from "@/api/komodo-client";
import type { DeploymentListItem } from "@/api/komodo-client/types";

/** Whether the deployment's container / service is "up" (i.e. startable state). */
export function deploymentIsUp(state: Types.DeploymentState | undefined): boolean {
  if (!state) return false;
  return (
    state === Types.DeploymentState.Running ||
    state === Types.DeploymentState.Restarting ||
    state === Types.DeploymentState.Unhealthy
  );
}

/**
 * Whether the Deployment is in a state Core can't see the container for
 * (unknown / not deployed): logs, inspect and update checks are disabled.
 */
export function deploymentIsDownOrUnknown(
  state: Types.DeploymentState | undefined,
): boolean {
  return (
    state === undefined ||
    state === Types.DeploymentState.Unknown ||
    state === Types.DeploymentState.NotDeployed
  );
}

/** Whether the deployment is in a state where it exists (deployed). */
export function deploymentExists(state: Types.DeploymentState | undefined): boolean {
  return !!state && state !== Types.DeploymentState.NotDeployed;
}

/** The container / service is in an error state. */
export function deploymentIsUnhealthy(state: Types.DeploymentState | undefined): boolean {
  return state === Types.DeploymentState.Unhealthy || state === Types.DeploymentState.Dead;
}

/** The container / service name, falling back to the deployment name. */
export function deploymentContainerName(
  deployment: Pick<DeploymentListItem, "name" | "info"> | undefined,
): string | undefined {
  if (!deployment) return undefined;
  return deployment.info.custom_name || deployment.name;
}

/**
 * The i18n key for a deployment state. Keys live under `deployment.state.*`
 * in the dictionaries; the English fallback is the raw state value so an
 * untranslated locale still renders something readable.
 */
export function deploymentStateKey(state: Types.DeploymentState | undefined): string {
  return state ? `deployment.state.${state}` : "deployment.state.unknown";
}
