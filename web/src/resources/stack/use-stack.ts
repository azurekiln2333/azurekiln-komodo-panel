/**
 * Reactive accessors for a Stack: the full resource (config + info) and the
 * list item (the same info as the list table, which carries the per service
 * image update state and the tags).
 *
 * Everything here is read through the shared query cache, so the header, the
 * tabs and the info widgets share one `GetStack` / `ListStacks` request.
 */
import { computed, toValue, type ComputedRef, type MaybeRefOrGetter } from "vue";
import type { Types } from "@/api/komodo-client";
import { useRead } from "@/lib/hooks";

/** The id or name of the Stack, as the route param gives it. */
export type StackId = MaybeRefOrGetter<string | undefined>;

/**
 * The Stack resource as the pages read it. Core's `GetStack` `info` carries
 * the same runtime fields as the `ListStacks` row (`state`, `swarm_id`,
 * `services`, ...) which the generated `StackInfo` does not declare, so the
 * page-facing type names them. Every one is optional: a Stack Core has not
 * cached yet has none of them.
 */
export type StackWithListItemInfo = Omit<Types.Stack, "info"> & {
  info?: Types.StackInfo & Partial<Types.StackListItemInfo>;
};

export function useStackId(id: StackId): ComputedRef<string> {
  return computed(() => toValue(id) ?? "");
}

/** `GetStack` — the config and the info, polled while the page is open. */
export function useStack(id: StackId) {
  const stackId = useStackId(id);
  const query = useRead(
    "GetStack",
    () => ({ stack: stackId.value }),
    {
      enabled: computed(() => !!stackId.value),
      refetchInterval: 30_000,
    },
  );
  /**
   * The resource, with `info` as Core actually sends it: the same runtime
   * fields as the `ListStacks` row (`state`, `swarm_id`, `services`, ...).
   */
  const data = computed(() => query.data.value) as ComputedRef<
    StackWithListItemInfo | undefined
  >;
  return { ...query, data };
}

/** The full resource, unwrapped. */
export function useFullStack(
  id: StackId,
): ComputedRef<StackWithListItemInfo | undefined> {
  const query = useStack(id);
  return computed(() => query.data.value);
}

/**
 * `ListStacks` — shared by every caller, so the header's per service update
 * state and the table rows come from one cached request.
 */
export function useStacks() {
  return useRead("ListStacks", {}, { refetchInterval: 30_000 });
}

/** The list item of this Stack (by id or name), as the table row has it. */
export function useStackListItem(
  id: StackId,
): ComputedRef<Types.StackListItem | undefined> {
  const stackId = useStackId(id);
  const stacks = useStacks();
  return computed(
    () =>
      stacks.data.value?.find(
        (stack) => stack.id === stackId.value || stack.name === stackId.value,
      ),
  );
}

/** `GetStackActionState` — which executions are in flight. */
export function useStackActionState(id: StackId, enabled: MaybeRefOrGetter<boolean> = true) {
  const stackId = useStackId(id);
  return useRead(
    "GetStackActionState",
    () => ({ stack: stackId.value }),
    {
      enabled: computed(() => !!stackId.value && toValue(enabled)),
      refetchInterval: 5_000,
    },
  );
}

/** `ListStackServices` — the services on the host, polled while shown. */
export function useStackServices(id: StackId, refetchInterval: number | false = 10_000) {
  const stackId = useStackId(id);
  return useRead(
    "ListStackServices",
    () => ({ stack: stackId.value }),
    {
      enabled: computed(() => !!stackId.value),
      refetchInterval,
    },
  );
}

/**
 * The services whose latest image differs from the running one. A Stack's
 * list item info carries them; the full resource's info does not.
 */
export function useStackServicesWithUpdate(id: StackId) {
  const stack = useStackListItem(id);
  return computed(() => stack.value?.info.services?.filter((s) => s.update_available) ?? []);
}

/** Whether every service of the Stack has an image update pending. */
export function useStackUpdateAvailable(id: StackId) {
  const withUpdate = useStackServicesWithUpdate(id);
  return computed(() => withUpdate.value.length > 0);
}

/**
 * The names a Stack service can have: its deployed services and the ones its
 * latest files declare, so a service just added to the compose file (not yet
 * deployed) can already be configured.
 */
export function useStackServiceNames(id: StackId) {
  const stack = useStack(id);
  return computed(() => {
    const names = new Set<string>();
    const info = stack.data.value?.info;
    if (!info) return [];
    for (const service of info.deployed_services ?? []) {
      names.add(service.service_name);
    }
    for (const service of info.latest_services ?? []) {
      names.add(service.service_name);
    }
    return [...names].sort();
  });
}
