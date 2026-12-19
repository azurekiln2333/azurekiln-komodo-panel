/**
 * Pure rules behind the Stack pages: which execution buttons apply, which
 * tabs are available, and how a Stack state maps onto a badge tone.
 *
 * Komodo's semantics drive every rule (a per-service deploy is Compose only, a
 * paused container must be unpaused before it can start, and so on). The module
 * has no `@/` imports so `node --test` can load it directly.
 */

export type StackStateName =
  | "deploying"
  | "running"
  | "paused"
  | "stopped"
  | "created"
  | "restarting"
  | "dead"
  | "removing"
  | "unhealthy"
  | "down"
  | "unknown";

export type ContainerStateName =
  | "running"
  | "created"
  | "paused"
  | "restarting"
  | "exited"
  | "stopping"
  | "removing"
  | "dead"
  | undefined;

/** The badge tones the UI kit knows. */
export type StackTone =
  | "running"
  | "idle"
  | "building"
  | "error"
  | "warning"
  | "unknown";

/** The tone of a Stack's state badge, including the pending update signal. */
export function stackTone(state: StackStateName | undefined): StackTone {
  switch (state) {
    case "running":
      return "running";
    case "paused":
    case "stopped":
    case "created":
      return "idle";
    case "deploying":
    case "restarting":
    case "removing":
      return "building";
    case "unhealthy":
      return "warning";
    case "dead":
    case "down":
      return "error";
    default:
      return "unknown";
  }
}

/** Running, or unhealthy (running, but failing its healthcheck). */
export function stackIsUp(state: StackStateName | undefined): boolean {
  return state === "running" || state === "unhealthy";
}

/** States of a Stack that exists on the host. */
const DEPLOYED: ReadonlySet<StackStateName> = new Set([
  "running",
  "paused",
  "stopped",
  "created",
  "restarting",
  "unhealthy",
]);

export function stackIsDeployed(state: StackStateName | undefined): boolean {
  return !!state && DEPLOYED.has(state);
}

/**
 * The container actions one Stack service offers, by its container state.
 * `undefined` is a service without a container (never deployed, or removed);
 * only a deploy creates one.
 */
export function serviceContainerActions(containerState: ContainerStateName) {
  const exists = !!containerState;
  return {
    // Docker refuses to start a paused container: unpause it first.
    start: exists && containerState !== "running" && containerState !== "paused",
    stop: exists && containerState !== "exited",
    pause: containerState === "running",
    unpause: containerState === "paused",
  };
}

/** Whether the Deploy button applies. */
export function showDeploy(input: {
  state: StackStateName | undefined;
  service?: string;
  swarm: boolean;
}): boolean {
  if (input.state === undefined || input.state === "unknown") return false;
  // A Swarm Stack is only ever deployed whole.
  if (input.service !== undefined && input.swarm) return false;
  return true;
}

/** Whether Deploy must confirm first (it would recreate running containers). */
export function deployNeedsConfirm(input: {
  state: StackStateName | undefined;
  service?: string;
  containerState?: ContainerStateName;
}): boolean {
  if (input.service !== undefined) return !!input.containerState;
  return stackIsDeployed(input.state);
}

/** Destroy applies to a Stack (or service) which exists on the host. */
export function showDestroy(input: {
  state: StackStateName | undefined;
  service?: string;
  containerState?: ContainerStateName;
}): boolean {
  if (input.service !== undefined) return !!input.containerState;
  if (input.state === undefined) return false;
  return input.state !== "unknown" && input.state !== "down";
}

/** Pulling images is Compose only, and needs every compose file present. */
export function showPull(input: {
  swarm: boolean;
  missingFiles: number;
}): boolean {
  return !input.swarm && input.missingFiles === 0;
}

export function showRestart(input: {
  state: StackStateName | undefined;
  swarm: boolean;
  projectMissing: boolean;
  service?: string;
  containerState?: ContainerStateName;
}): boolean {
  if (input.swarm || input.projectMissing) return false;
  if (input.service !== undefined) return input.containerState === "running";
  return stackIsUp(input.state);
}

export function showStartStop(input: {
  state: StackStateName | undefined;
  swarm: boolean;
  service?: string;
  containerState?: ContainerStateName;
}): { start: boolean; stop: boolean } {
  if (input.swarm) return { start: false, stop: false };
  const state = input.state ?? "unknown";
  if (state === "down" || state === "unknown") {
    return { start: false, stop: false };
  }
  const actions = input.service
    ? serviceContainerActions(input.containerState)
    : undefined;
  return {
    start: actions ? actions.start : state !== "running",
    stop: actions ? actions.stop : state !== "stopped",
  };
}

export function showPauseUnpause(input: {
  state: StackStateName | undefined;
  swarm: boolean;
  projectMissing: boolean;
  service?: string;
  containerState?: ContainerStateName;
}): { pause: boolean; unpause: boolean } {
  if (input.swarm || input.projectMissing) {
    return { pause: false, unpause: false };
  }
  const actions = input.service
    ? serviceContainerActions(input.containerState)
    : undefined;
  return {
    unpause: actions ? actions.unpause : input.state === "paused",
    pause: actions ? actions.pause : stackIsUp(input.state),
  };
}

/** `RunStackService` (a one-off `docker compose run`) is Compose only. */
export function showRunService(input: {
  swarm: boolean;
  service?: string;
}): boolean {
  return !input.swarm && !!input.service;
}

/**
 * The services a redeploy names: none (the whole Stack) for a Swarm Stack,
 * where Core takes no service list and redeploys everything, or with
 * `auto_update_all_services`; else only the services with an update.
 */
export function updateRedeployServices(info: {
  swarm_id?: string;
  auto_update_all_services?: boolean;
  services: { service: string; update_available: boolean }[];
}): string[] {
  if (info.swarm_id || info.auto_update_all_services) return [];
  return info.services
    .filter((service) => service.update_available)
    .map((service) => service.service);
}

/**
 * The tabs shown for a Stack: its Info tab only exists for a Stack whose files
 * live outside the config (on the host or in a git repo), and the log tab only
 * while the Stack is up and the user may read its logs.
 */
export function stackTabsAvailability(input: {
  state: StackStateName | undefined;
  filesOnHost: boolean;
  repo: boolean;
  linkedRepo: string;
  permissionLevel: string | undefined;
  specific: readonly string[];
}): { hideInfo: boolean; infoDisabled: boolean; hideLogs: boolean } {
  const { state, filesOnHost, repo, linkedRepo, permissionLevel, specific } =
    input;
  return {
    hideInfo: !filesOnHost && !repo && !linkedRepo,
    // Core only returns the cached contents to Write on the Stack (or, masked,
    // to Inspect): without either the tab has nothing to show.
    infoDisabled: permissionLevel !== "Write" && !specific.includes("Inspect"),
    hideLogs:
      state === undefined ||
      state === "unknown" ||
      state === "down" ||
      !specific.includes("Logs"),
  };
}

/** The mode picker of a Stack's compose source. */
export type StackMode = "ui" | "host" | "repo";

export function stackMode(config: {
  files_on_host?: boolean;
  file_contents?: string;
  repo?: string;
  linked_repo?: string;
} | undefined): StackMode | undefined {
  if (!config) return undefined;
  if (config.files_on_host) return "host";
  if (config.linked_repo || config.repo) return "repo";
  if (config.file_contents) return "ui";
  return undefined;
}

/** Default compose file shown in the UI-defined editor while it is empty. */
export const DEFAULT_STACK_FILE_CONTENTS = `## Add your compose file here
services:
  hello_world:
    image: hello-world
    # networks:
    #   - default
    # ports:
    #   - 3000:3000
    # volumes:
    #   - data:/data

# networks:
#   default: {}

# volumes:
#   data:
`;
