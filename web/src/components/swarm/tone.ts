/**
 * Map the Komodo colour-intention vocabulary (`Good`, `Warning`, ...) onto
 * the AzureKiln `StatusBadge` tone vocabulary.
 */
import type { StatusTone } from "@/ui";
import type { SwarmColorIntention } from "@/components/swarm/color";

export function intentionTone(intent: SwarmColorIntention | string | undefined): StatusTone {
  switch (intent) {
    case "Good":
      return "running";
    case "Warning":
      return "warning";
    case "Critical":
      return "error";
    case "Neutral":
      return "idle";
    default:
      return "unknown";
  }
}
