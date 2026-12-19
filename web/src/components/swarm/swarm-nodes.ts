/**
 * Swarm node helper utilities.
 *
 * Ports `komodo-main/ui/src/lib/swarm-nodes.ts`:
 *  - `swarmNodeKey`: stable row key (ID, so a rejoined node with the same
 *    hostname but a new ID remains selectable independently).
 *  - `swarmNodeLabels`: human readable names for selected node IDs.
 *  - `swarmNodeLabelPairs`: sorted `[key, value]` label entries.
 */
import type { SwarmNodeListItem } from "@/api/komodo-client/types";

export function swarmNodeKey(node: Pick<SwarmNodeListItem, "ID" | "Hostname">): string {
  return node.ID ?? node.Hostname ?? "";
}

export function swarmNodeLabels(nodes: SwarmNodeListItem[], ids: string[]): string[] {
  return ids.map((id) => {
    const node = nodes.find((n) => n.ID === id);
    return node?.Hostname ?? node?.Name ?? id;
  });
}

export function swarmNodeLabelPairs(
  labels: Record<string, string> | undefined,
): [string, string][] {
  if (!labels) return [];
  return Object.entries(labels).sort(([a], [b]) => a.localeCompare(b));
}
