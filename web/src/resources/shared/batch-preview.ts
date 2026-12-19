/**
 * What the batch dialog tells about each selected resource (by name) before
 * a request is confirmed, and whether it can be: a resource the user lacks
 * the permission on (Write to delete or commit, Execute otherwise) is
 * refused, and blocks the confirm until it is deselected.
 *
 * Ported from `komodo-main/ui/src/resources/batch-preview.tsx`, without the
 * Resource Sync run / commit previews (those live in the sync folder).
 */
import { computed, ref, type ComputedRef, type Ref } from "vue";
import { Types } from "@/api/komodo-client";
import { batchPermissionNeeded, batchPermissionRefusal } from "@/lib/batch";
import { komodoClient, useIsAuthenticated, useRead, useUser } from "@/lib/hooks";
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

  const admin = computed(() => user.value?.admin);

  const names = computed(() =>
    request() ? selected.value : [],
  );

  const needed = computed(() =>
    request() ? batchPermissionNeeded(request()!) : undefined,
  );

  /** One permission read per selected resource, only for a non-admin. */
  const permissions = computed(() =>
    (admin.value === false ? names.value : []).map((name) =>
      useRead(
        "GetPermission",
        { target: { type, id: name } },
        { enabled: () => authenticated.value },
      ),
    ),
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

    names.value.forEach((name, index) => {
      const query = permissions.value[index];
      const permission = query?.data.value as
        | Types.PermissionLevelAndSpecifics
        | Types.PermissionLevel
        | undefined;
      if (permission === undefined) {
        // Not answered yet (eg. the resource is gone): Core's refusal tells.
        if (query && !query.isFetching.value) loading = true;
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
