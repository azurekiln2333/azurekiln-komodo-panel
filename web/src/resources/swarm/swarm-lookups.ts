/**
 * Shared fetch/normalise helpers for the Swarm views.
 *
 * Every Swarm sub-page derives its row from the Swarm list reads: the list
 * endpoints need only Read on the Swarm, while `Inspect*` additionally needs
 * the Inspect permission (used only by the Inspect tabs). Keeping the matching
 * rules here guarantees the pages agree on ID vs. name resolution and short-id
 * prefixes.
 */
import type {
  SwarmConfigListItem,
  SwarmSecretListItem,
  SwarmServiceListItem,
  SwarmStack,
  SwarmStackListItem,
  SwarmTaskListItem,
} from "@/api/komodo-client/types";
import { Types } from "@/api/komodo-client";
import { swarmStackServices } from "@/resources/swarm/stack-services";

/** Find a Swarm node: by ID, hostname, or short ID prefix. */
export function findSwarmNode<T extends { ID?: string; Hostname?: string }>(
  nodes: T[] | undefined,
  idOrName: string,
): T | undefined {
  const list = nodes ?? [];
  return (
    list.find((node) => node.ID === idOrName || node.Hostname === idOrName) ??
    // Accept short ids too.
    list.find((node) => !!idOrName && !!node.ID?.startsWith(idOrName))
  );
}

/** Find a Swarm service: match on name first, then ID prefix (short ids). */
export function findSwarmService<T extends { ID?: string; Name?: string }>(
  services: T[] | undefined,
  idOrName: string,
): T | undefined {
  return (services ?? []).find(
    (service) =>
      !!idOrName &&
      (service.Name === idOrName || !!service.ID?.startsWith(idOrName)),
  );
}

/** Find a Swarm task by ID or short ID prefix. */
export function findSwarmTask<T extends { ID?: string }>(
  tasks: T[] | undefined,
  id: string,
): T | undefined {
  return (tasks ?? []).find((task) => !!id && !!task.ID?.startsWith(id));
}

/** Find a Swarm stack by exact Name. */
export function findSwarmStack<T extends { Name?: string }>(
  stacks: T[] | undefined,
  name: string,
): T | undefined {
  return (stacks ?? []).find((stack) => stack.Name === name);
}

/** Find a Swarm config: by ID or Name. */
export function findSwarmConfig<T extends { ID?: string; Name?: string }>(
  configs: T[] | undefined,
  idOrName: string,
): T | undefined {
  return (configs ?? []).find(
    (config) => config.ID === idOrName || config.Name === idOrName,
  );
}

/** Find a Swarm secret: by ID or Name. */
export function findSwarmSecret<T extends { ID?: string; Name?: string }>(
  secrets: T[] | undefined,
  idOrName: string,
): T | undefined {
  return (secrets ?? []).find(
    (secret) => secret.ID === idOrName || secret.Name === idOrName,
  );
}

/**
 * Build the full `SwarmStack` of the stack page from the list reads: the
 * stack's own services and their tasks.
 */
export function buildSwarmStack(
  stackName: string,
  stacks: SwarmStackListItem[] | undefined,
  services: SwarmServiceListItem[] | undefined,
  tasks: SwarmTaskListItem[] | undefined,
): SwarmStack | undefined {
  const item = findSwarmStack(stacks, stackName);
  if (!item?.Name) return undefined;
  const stackServices = swarmStackServices(item.Name, stacks ?? [], services ?? []);
  const ids = stackServices
    .map((service) => service.ID)
    .filter((id): id is string => !!id);
  return {
    Name: item.Name,
    State: item.State ?? Types.SwarmState.Unknown,
    Services: stackServices,
    Tasks: (tasks ?? []).filter((task) => !!task.ServiceID && ids.includes(task.ServiceID)),
  };
}

/** Tasks attached to one Swarm service. */
export function tasksForService(
  tasks: SwarmTaskListItem[] | undefined,
  serviceId: string | undefined,
): SwarmTaskListItem[] {
  return (tasks ?? []).filter((task) => !!serviceId && task.ServiceID === serviceId);
}

/** Tasks attached to one Swarm node. */
export function tasksForNode(
  tasks: SwarmTaskListItem[] | undefined,
  nodeId: string | undefined,
): SwarmTaskListItem[] {
  return (tasks ?? []).filter((task) => !!nodeId && task.NodeID === nodeId);
}

/** Services using a config (by name). */
export function servicesForConfig(
  services: SwarmServiceListItem[] | undefined,
  config: string | undefined,
): SwarmServiceListItem[] {
  return (services ?? []).filter((service) => !!config && (service.Configs ?? []).includes(config));
}

/** Services using a secret (by name). */
export function servicesForSecret(
  services: SwarmServiceListItem[] | undefined,
  secret: string | undefined,
): SwarmServiceListItem[] {
  return (services ?? []).filter((service) => !!secret && (service.Secrets ?? []).includes(secret));
}

/** Tasks using a config (by name). */
export function tasksForConfig(
  tasks: SwarmTaskListItem[] | undefined,
  config: string | undefined,
): SwarmTaskListItem[] {
  return (tasks ?? []).filter((task) => !!config && (task.Configs ?? []).includes(config));
}

/** Tasks using a secret (by name). */
export function tasksForSecret(
  tasks: SwarmTaskListItem[] | undefined,
  secret: string | undefined,
): SwarmTaskListItem[] {
  return (tasks ?? []).filter((task) => !!secret && (task.Secrets ?? []).includes(secret));
}

export type { SwarmConfigListItem, SwarmSecretListItem, SwarmServiceListItem, SwarmTaskListItem };
