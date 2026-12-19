/**
 * Swarm resource detail page URLs.
 *
 * Matches Komodo's original routing: `/swarms/:id/swarm-<type>/<id-or-name>`.
 */
export type SwarmResourceType =
  | "Node"
  | "Service"
  | "Task"
  | "Secret"
  | "Config"
  | "Stack";

export function swarmResourcePath(
  swarmId: string,
  type: SwarmResourceType,
  resourceId: string,
): string {
  return `/swarms/${encodeURIComponent(swarmId)}/swarm-${type.toLowerCase()}/${encodeURIComponent(resourceId)}`;
}

export const SWARM_RESOURCE_TYPES: readonly SwarmResourceType[] = [
  "Node",
  "Stack",
  "Service",
  "Task",
  "Config",
  "Secret",
];
