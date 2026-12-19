/**
 * Deployment list-item access and detail hooks.
 *
 * Mirrors `komodo-main/ui/src/resources/deployment/index.tsx`:
 *  - `useDeployments`: the full `ListDeployments` rows
 *  - `useDeployment`: one row from the list, by id
 *  - `useFullDeployment`: `GetDeployment` (the full `config`)
 *  - `useDeploymentActionState`: `GetDeploymentActionState` (deploying / pulling …)
 *  - `useDeploymentContainer`: `GetDeploymentContainer` (live Docker state)
 *  - `deploymentContainerName`: the deployed container / service name
 */
import { computed, type ComputedRef } from "vue";
import { Types } from "@/api/komodo-client";
import type { DeploymentListItem } from "@/api/komodo-client/types";
import { useRead } from "@/lib/hooks";

/** All Deployment rows from `ListDeployments`. */
export function useDeployments(refetchInterval: number | false = 15_000) {
  return useRead("ListDeployments", () => ({}), { refetchInterval });
}

/** Every Deployment with its full `config` (`ListFullDeployments`), for dashboards. */
export function useFullDeployments(refetchInterval: number | false = 30_000) {
  return useRead("ListFullDeployments", () => ({}), { refetchInterval });
}

/** The Deployment's row from `ListDeployments`, by id or (with `useName`) by name. */
export function useDeployment(
  id: string | undefined,
  useName = false,
  refetchInterval: number | false = 15_000,
): ComputedRef<DeploymentListItem | undefined> {
  const list = useDeployments(refetchInterval);
  return computed(() =>
    (list.data.value ?? []).find((deployment) =>
      useName ? deployment.name === id : deployment.id === id,
    ),
  );
}

/** The Deployment's full resource (`GetDeployment`): the `config` lives here. */
export function useFullDeployment(
  id: string | undefined,
): ComputedRef<{ config?: Types.DeploymentConfig } | undefined> {
  const full = useRead(
    "GetDeployment",
    () => ({ deployment: id ?? "" }),
    { enabled: computed(() => !!id), refetchInterval: 30_000 },
  );
  return computed(() => full.data.value as { config?: Types.DeploymentConfig } | undefined);
}

/** The container / service name: the configured custom name, else the deployment name. */
export function deploymentContainerName(
  deployment: DeploymentListItem | undefined,
): string | undefined {
  if (!deployment) return undefined;
  return deployment.info.custom_name || deployment.name;
}

/** The deployment's action state (deploying / pulling / stopping …). */
export function useDeploymentActionState(id: string | undefined) {
  return useRead(
    "GetDeploymentActionState",
    () => ({ deployment: id ?? "" }),
    { enabled: computed(() => !!id), refetchInterval: 5_000 },
  );
}

/** The deployment's live container (needs the `Terminal`/`Inspect` permission). */
export function useDeploymentContainer(
  id: string | undefined,
  enabled: ComputedRef<boolean> = computed(() => !!id),
) {
  return useRead(
    "GetDeploymentContainer",
    () => ({ deployment: id ?? "" }),
    { enabled, refetchInterval: 10_000 },
  );
}
