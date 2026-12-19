/**
 * Resource Sync page entry point: the shared hooks every Sync component
 * reads through, and the `ResourceSyncComponents` map wired into
 * `web/src/resources/index.ts`.
 */
import { computed, type Ref } from "vue";
import { useListItem, usePermissions, useRead } from "@/lib/hooks";
import { Types } from "@/api/komodo-client";
import { syncFilesHidden } from "@/lib/sync";
import ResourceSyncTable from "./ResourceSyncTable.vue";
import ResourceSyncTabs from "./ResourceSyncTabs.vue";
import ResourceSyncState from "./ResourceSyncState.vue";
import ResourceSyncIcon from "./ResourceSyncIcon.vue";
import ResourceSyncNew from "./ResourceSyncNew.vue";
import ResourceSyncBatchExecutions from "./ResourceSyncBatchExecutions.vue";
import ResourceSyncDescription from "./ResourceSyncDescription";
import ResourceSyncLastSync from "./ResourceSyncLastSync.vue";
import ResourceSyncHash from "./ResourceSyncHash.vue";
import ResourceSyncSource from "./ResourceSyncSource.vue";
import { RefreshSync, ExecuteSync, CommitSync } from "./executions";
import type { RequiredResourceComponents } from "@/resources/shared/types";

/**
 * The ResourceSync list item lookup shared by every Sync component. Items are
 * fetched through the batched per-type cache, so several lookups on one page
 * collapse into one `ListResourceSyncs` call.
 */
export function useResourceSync(
  id: string | undefined,
  useName?: boolean,
  refetchInterval?: number | false,
) {
  return useListItem("ResourceSync", id, useName, refetchInterval) as
    | Types.ResourceSyncListItem
    | undefined;
}

/** The full Sync (config + info), polled while its page is open. */
export function useFullResourceSync(id: string): Ref<Types.ResourceSync | undefined> {
  return useRead("GetResourceSync", { sync: id }, { refetchInterval: 30_000 }).data;
}

/** The Sync's action state (`syncing`), polled at 5s. */
export function useResourceSyncActionState(
  id: string,
): Ref<Types.ResourceSyncActionState | undefined> {
  return useRead("GetResourceSyncActionState", { sync: id }, { refetchInterval: 5_000 }).data;
}

/** Whether Core hides the sync files from this user (no Write, no Inspect). */
export function useSyncFilesHidden(id: string) {
  const perms = usePermissions({ type: "ResourceSync", id });
  return computed(() =>
    syncFilesHidden(perms.value.level, perms.value.specific),
  );
}

/**
 * Whether the sync currently has nothing to change: no pending resource /
 * variable / user group updates, no pending deploys and no pending error.
 * This is what hides the Execute / Commit affordances.
 */
export function useResourceSyncNoChanges(id: string | undefined) {
  const sync = useFullResourceSync(id ?? "");
  return computed(() => {
    const info = sync.value?.info;
    if (!info) return true;
    return (
      !info.resource_updates?.length &&
      !info.variable_updates?.length &&
      !info.user_group_updates?.length &&
      !info.pending_deploys?.length &&
      !info.pending_error &&
      !info.pending_deploy_error
    );
  });
}

export const ResourceSyncComponents: RequiredResourceComponents<
  Types.ResourceSyncConfig,
  Types.ResourceSyncInfo,
  Types.ResourceSyncListItemInfo
> = {
  useListItem: useResourceSync,
  useFull: (id: string) => useFullResourceSync(id).value,
  useResourceLinks: () => undefined,
  useDashboardSummaryData: () => {
    const summary = useRead("GetResourceSyncsSummary", {}, { refetchInterval: 10_000 }).data.value;
    return [
      { title: "Ok", intention: "Good", value: summary?.ok ?? 0 },
      { title: "Syncing", intention: "Warning", value: summary?.syncing ?? 0 },
      { title: "Pending", intention: "Neutral", value: summary?.pending ?? 0 },
      { title: "Failed", intention: "Critical", value: summary?.failed ?? 0 },
      { title: "Unknown", intention: "Unknown", value: summary?.unknown ?? 0 },
    ];
  },
  Description: ResourceSyncDescription,
  New: ResourceSyncNew,
  BatchExecutions: ResourceSyncBatchExecutions,
  Table: ResourceSyncTable,
  Icon: ResourceSyncIcon,
  State: ResourceSyncState,
  Config: ResourceSyncTabs,
  Info: {
    Source: ResourceSyncSource,
    LastSync: ResourceSyncLastSync,
    Hash: ResourceSyncHash,
  },
  Executions: {
    RefreshSync,
    ExecuteSync,
    CommitSync,
  },
};
