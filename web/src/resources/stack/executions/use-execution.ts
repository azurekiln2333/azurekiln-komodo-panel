/**
 * The shared plumbing of the Stack execution buttons.
 *
 * Every button decides on its own whether it applies (`../actions.ts`), but
 * they all read the same queries (the list item, the full resource, the
 * services and the action state) and send their request through `useExecute`
 * with the action state re-queried afterwards.
 */
import { computed, type ComputedRef, type Ref } from "vue";
import { Types } from "@/api/komodo-client";
import { useExecute, useInvalidateActionStateAfter } from "@/lib/hooks";
import {
  useStack,
  useStackListItem,
  useStackActionState,
  useStackServices,
} from "../use-stack";
import type { ContainerStateName, StackStateName } from "../actions";

/** The Stack executions a page drives. */
export type StackExecutable =
  | "DeployStack"
  | "DeployStackIfChanged"
  | "CancelStackDeploy"
  | "PullStack"
  | "StartStack"
  | "RestartStack"
  | "PauseStack"
  | "UnpauseStack"
  | "StopStack"
  | "DestroyStack"
  | "RunStackService";

/** The action state booleans, as Core returns them. */
export interface StackActionStateLike {
  deploying?: boolean;
  pulling?: boolean;
  starting?: boolean;
  restarting?: boolean;
  pausing?: boolean;
  unpausing?: boolean;
  stopping?: boolean;
  destroying?: boolean;
  running_services?: number;
}

/** The container state as the action rules take it. */
function containerStateName(
  state: Types.ContainerStateStatusEnum | undefined,
): ContainerStateName {
  switch (state) {
    case Types.ContainerStateStatusEnum.Running:
      return "running";
    case Types.ContainerStateStatusEnum.Created:
      return "created";
    case Types.ContainerStateStatusEnum.Paused:
      return "paused";
    case Types.ContainerStateStatusEnum.Restarting:
      return "restarting";
    case Types.ContainerStateStatusEnum.Exited:
      return "exited";
    case Types.ContainerStateStatusEnum.Stopping:
      return "stopping";
    case Types.ContainerStateStatusEnum.Removing:
      return "removing";
    case Types.ContainerStateStatusEnum.Dead:
      return "dead";
    default:
      return undefined;
  }
}

/** The Stack state as the action rules take it. */
function stackStateName(
  state: Types.StackState | undefined,
): StackStateName | undefined {
  return state as StackStateName | undefined;
}

/**
 * Everything an execution button needs to know about its Stack: its state,
 * whether it targets a Swarm, whether the compose project is on the host, and
 * the scoped service's container state.
 */
export function useStackExecutionScope({
  id,
  service,
}: {
  /** The Stack id or name. */
  id: () => string;
  /** The single service a Stack service page scopes its executions to. */
  service?: () => string | undefined;
}) {
  const stackItem = useStackListItem(id);
  const full = useStack(id);
  const services = useStackServices(id, false);
  const actionState = useStackActionState(id);

  const state = computed(() =>
    stackStateName(stackItem.value?.info.state) ??
    stackStateName(full.data.value?.info?.state),
  );
  const swarm = computed(
    () =>
      !!stackItem.value?.info.swarm_id ||
      !!full.data.value?.config?.swarm_id ||
      !!full.data.value?.info?.swarm_id,
  );
  const projectMissing = computed(
    () =>
      !!stackItem.value?.info.project_missing ||
      !!full.data.value?.info?.project_missing,
  );
  const missingFiles = computed(
    () =>
      stackItem.value?.info.missing_files?.length ??
      full.data.value?.info?.missing_files?.length ??
      0,
  );
  const containerState = computed<ContainerStateName>(() => {
    const scoped = service?.();
    if (!scoped) return undefined;
    return containerStateName(
      services.data.value?.find((s) => s.service === scoped)?.container?.state,
    );
  });
  const name = computed(
    () => stackItem.value?.name ?? full.data.value?.name,
  );
  const loaded = computed(() => !!stackItem.value || !!full.data.value);
  /** The `services` argument: the one scoped service, else every service. */
  const servicesParam = computed(() => (service?.() ? [service()!] : []));
  const target = computed(() =>
    [name.value ?? id(), service?.()].filter(Boolean).join(" - "),
  );

  return {
    stackItem,
    full,
    services,
    actionState,
    state,
    swarm,
    projectMissing,
    missingFiles,
    containerState,
    name,
    loaded,
    servicesParam,
    target,
  };
}

/** Whether one of the Stack's executions is currently in flight. */
export function useStackBusy(
  actionState:
    | ComputedRef<StackActionStateLike | undefined>
    | { data: Ref<StackActionStateLike | undefined> },
) {
  return computed(() => {
    const s = "data" in actionState ? actionState.data.value : actionState.value;
    if (!s) return false;
    return Boolean(
      s.deploying ||
        s.pulling ||
        s.starting ||
        s.restarting ||
        s.pausing ||
        s.unpausing ||
        s.stopping ||
        s.destroying,
    );
  });
}

/**
 * One execution request. Failures are toasted by `useExecute` itself, so the
 * caller only awaits the request.
 */
export function useStackExecution<T extends StackExecutable>(
  type: T,
  params: () => Record<string, unknown>,
) {
  const { mutate, mutateAsync, isPending, error } = useExecute(
    type,
    mutationOptionsAfterActionState(),
  );

  /** Sends the request, ignoring the rejection `useExecute` already showed. */
  async function execute() {
    try {
      await mutateAsync(params() as never);
      return true;
    } catch {
      return false;
    }
  }

  return { mutate, mutateAsync, execute, isPending, error };
}

/**
 * `useInvalidateActionStateAfter` returns a `setTimeout` handle, which the
 * mutation options reject (they want `void`), so the handle is dropped here.
 */
export function mutationOptionsAfterActionState() {
  const { onSuccess } = useInvalidateActionStateAfter("GetStackActionState");
  return {
    onSuccess: () => {
      onSuccess();
    },
  };
}
