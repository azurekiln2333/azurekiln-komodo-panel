/**
 * Pure helpers for the Stack Services table and the `RunStackService` modal.
 *
 * No `@/` imports: `node --test` loads this module directly.
 */

/** The six badge tones the UI kit knows (`StatusBadge`). */
export type ServiceTone =
  | "running"
  | "idle"
  | "building"
  | "error"
  | "warning"
  | "unknown";

/**
 * The badge tone of a Stack service: its Swarm state, or its container state
 * (with `unhealthy` taking precedence when the healthcheck reports it).
 */
export function serviceTone(
  service: {
    container?: { state?: string; health?: string };
    swarm_service?: { State?: string };
  },
  stackUnknown: boolean,
): ServiceTone {
  const swarmState = service.swarm_service?.State;
  if (swarmState) {
    switch (swarmState.toLowerCase()) {
      case "running":
        return "running";
      case "paused":
      case "completed":
        return "idle";
      case "starting":
      case "pending":
      case "preparing":
      case "assigning":
        return "building";
      case "failed":
      case "rejected":
      case "down":
        return "error";
      default:
        return "unknown";
    }
  }
  const container = service.container;
  if (!container?.state) return stackUnknown ? "unknown" : "idle";
  if (container.state === "running" && container.health === "unhealthy") {
    return "error";
  }
  switch (container.state) {
    case "running":
      return "running";
    case "paused":
    case "created":
      return "idle";
    case "restarting":
      return "building";
    case "exited":
    case "dead":
    case "removing":
      return "error";
    default:
      return "unknown";
  }
}

/** Whether a service has a container on the host or a Swarm service. */
export function serviceHasRuntime(service: {
  container?: unknown;
  swarm_service?: unknown;
}): boolean {
  return !!service.container || !!service.swarm_service;
}

/**
 * Whether a `RunStackService` modal can be opened for a service: Compose only
 * (Core runs `docker compose run` against the service's container).
 */
export function canRunService(
  service: { container?: unknown; swarm_service?: unknown } | undefined,
  swarm: boolean,
): boolean {
  return !!service && !swarm && !!service.container;
}

/**
 * The arguments of a `RunStackService` call, from the modal form. Empty
 * strings are left out so Core falls back to the image defaults.
 */
export function runServiceParams(input: {
  stack: string;
  service: string;
  command: string;
  noTty: boolean;
  noDeps: boolean;
  detach: boolean;
  servicePorts: boolean;
  pull: boolean;
  workdir: string;
  user: string;
  entrypoint: string;
  env: string;
}): {
  stack: string;
  service: string;
  command: string[];
  no_tty: boolean;
  no_deps: boolean;
  detach: boolean;
  service_ports: boolean;
  pull: boolean;
  workdir?: string;
  user?: string;
  entrypoint?: string;
  env?: Record<string, string>;
} {
  const command = input.command.trim()
    ? input.command.trim().split(/\s+/)
    : [];
  const env: Record<string, string> = {};
  for (const line of input.env.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    env[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }
  return {
    stack: input.stack,
    service: input.service,
    command,
    no_tty: input.noTty,
    no_deps: input.noDeps,
    detach: input.detach,
    service_ports: input.servicePorts,
    pull: input.pull,
    ...(input.workdir.trim() ? { workdir: input.workdir.trim() } : {}),
    ...(input.user.trim() ? { user: input.user.trim() } : {}),
    ...(input.entrypoint.trim() ? { entrypoint: input.entrypoint.trim() } : {}),
    ...(Object.keys(env).length ? { env } : {}),
  };
}
