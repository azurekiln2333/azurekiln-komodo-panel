/**
 * Stack → services resolution.
 *
 * Ports `komodo-main/ui/src/pages/swarm/stack/index.tsx`'s
 * `swarmStackServices`: Docker names a stack's services `<stack>_<service>`,
 * and a service matching several stacks (eg. `app` and `app_v2`) is the one
 * of the longest stack name.
 */
import type { SwarmServiceListItem, SwarmStackListItem } from "@/api/komodo-client/types";

export function swarmStackServices(
  stack: string,
  stacks: SwarmStackListItem[],
  services: SwarmServiceListItem[],
): SwarmServiceListItem[] {
  const prefix = `${stack}_`;
  const longer = stacks
    .map((item) => item.Name)
    .filter((name): name is string => !!name && name.startsWith(prefix));
  return services.filter(
    (service) =>
      service.Name?.startsWith(prefix) &&
      !longer.some((name) => service.Name?.startsWith(`${name}_`)),
  );
}
