/**
 * What the batch dialog tells about each selected resource (by name) before
 * a request is confirmed, and whether it can be: a resource the user lacks
 * the permission on (Write to delete or commit, Execute otherwise) is
 * refused, and blocks the confirm until it is deselected.
 *
 * Ported from `komodo-main/ui/src/resources/batch-preview.tsx`, without the
 * Resource Sync run / commit previews (those live in the sync folder).
 */
import {
  computed,
  ref,
  watch,
  type ComputedRef,
  type Ref,
} from "vue";
import { Types } from "@/api/komodo-client";
import { batchPermissionNeeded, batchPermissionRefusal } from "@/lib/batch";
import {
  komodoClient,
  sendableJwt,
  useIsAuthenticated,
  useJwt,
  useUser,
} from "@/lib/hooks";
import type { UsableResource } from "@/lib/targets";

/**
 * A tiny mutation handle for a batch request whose name is only known at
 * click time: `useWrite` / `useExecute` take a literal request type, so the
 * batch dialog sends through the same client those hooks wrap.
 */
export function useBatchRequest(kind: "Write" | "Execute") {
  const pending = ref(false);

  async function mutateAsync(
    request: string,
    params: Record<string, unknown>,
  ): Promise<unknown> {
    pending.value = true;
    try {
      const client = komodoClient() as unknown as {
        write: (type: string, params: unknown) => Promise<unknown>;
        execute: (type: string, params: unknown) => Promise<unknown>;
      };
      return kind === "Write"
        ? await client.write(request, params)
        : await client.execute(request, params);
    } finally {
      pending.value = false;
    }
  }

  return { mutateAsync, isPending: pending };
}

export interface BatchPreview {
  /** The selected resources Core would refuse the request on. */
  refused: string[];
  /** Confirming isn't possible: a resource is refused, or one isn't known yet. */
  blocked: boolean;
  /** Whether the preview is still loading. */
  loading: boolean;
}

type PermissionAnswer =
  | Types.PermissionLevelAndSpecifics
  | Types.PermissionLevel;

/**
 * Why Core would refuse `request` on each of these resources (by name) for
 * the user's permission on it. Nothing is asked for an admin.
 */
export function useBatchPreview(
  type: UsableResource,
  request: () => string | undefined,
  selected: Ref<string[]>,
): ComputedRef<BatchPreview> {
  const user = useUser().data;
  const authenticated = useIsAuthenticated();
  const jwt = useJwt();

  const admin = computed(() => user.value?.admin);

  const names = computed(() =>
    request() ? selected.value : [],
  );

  const needed = computed(() =>
    request() ? batchPermissionNeeded(request()!) : undefined,
  );

  /**
   * One permission read per selected resource, only for a non-admin.
   *
   * A plain client read cached here, keyed by resource name: `useRead`
   * inside a `computed` would register a new query observer on every
   * re-evaluation. `permissionSeq` bumps on every answer so the returned
   * computed re-evaluates with the cache.
   */
  const answers = ref(new Map<string, PermissionAnswer | null>());
  const permissionSeq = ref(0);
  const requested = new Set<string>();

  function requestPermission(name: string) {
    if (!name || requested.has(name)) return;
    const token = jwt.value;
    if (!sendableJwt(token)) return;
    requested.add(name);
    komodoClient(token)
      .read("GetPermission", { target: { type, id: name } })
      .then(
        (answer) => {
          const next = new Map(answers.value);
          next.set(name, answer as PermissionAnswer);
          answers.value = next;
          permissionSeq.value += 1;
        },
        () => {
          // No answer: Core's refusal tells, and a later ask retries.
          const next = new Map(answers.value);
          next.set(name, null);
          answers.value = next;
          permissionSeq.value += 1;
          requested.delete(name);
        },
      )
      .finally(() => {
        permissionSeq.value += 1;
      });
  }

  watch(
    [admin, authenticated, names, jwt],
    () => {
      if (admin.value !== false || !authenticated.value) return;
      for (const name of names.value) requestPermission(name);
    },
    { immediate: true },
  );

  return computed(() => {
    const refused: string[] = [];
    let loading = false;

    if (admin.value === undefined) {
      // The user isn't known yet.
      return { refused, blocked: true, loading: true };
    }
    if (admin.value) {
      return { refused, blocked: false, loading: false };
    }

    const req = needed.value;
    if (!req) return { refused, blocked: false, loading: false };

    void permissionSeq.value;

    names.value.forEach((name) => {
      const permission = answers.value.get(name);
      if (permission === undefined) {
        // Not answered yet: still loading while the request is in flight.
        if (requested.has(name)) loading = true;
        return;
      }
      if (permission === null) {
        // Core didn't answer (eg. the resource is gone): its refusal tells.
        return;
      }
      const level =
        typeof permission === "string" ? permission : permission.level;
      const refusal = batchPermissionRefusal(level, req);
      if (refusal) refused.push(name);
    });

    return { refused, blocked: loading || refused.length > 0, loading };
  });
}
