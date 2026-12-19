/**
 * Deployment state → colour intention.
 *
 * Mirrors `komodo-main/ui/src/lib/color.ts`'s `deploymentStateIntention`,
 * including the `update_available` flag: a running deployment with a newer
 * image is a Warning, not Good.
 */
import { Types } from "@/api/komodo-client";

export type DeploymentColorIntention = "Good" | "Warning" | "Critical" | "Unknown" | "Neutral";

export function deploymentStateIntention(
  state: Types.DeploymentState | string | undefined,
  updateAvailable?: boolean,
): DeploymentColorIntention {
  switch (state) {
    case Types.DeploymentState.Running:
      return updateAvailable ? "Warning" : "Good";
    case Types.DeploymentState.Restarting:
    case Types.DeploymentState.Created:
    case Types.DeploymentState.Paused:
    case Types.DeploymentState.Exited:
      return "Warning";
    case Types.DeploymentState.Unhealthy:
    case Types.DeploymentState.Dead:
      return "Critical";
    case Types.DeploymentState.Deploying:
      return "Warning";
    case Types.DeploymentState.NotDeployed:
      return "Neutral";
    default:
      return "Unknown";
  }
}

export function deploymentIntentionColor(intention: DeploymentColorIntention): string {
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
