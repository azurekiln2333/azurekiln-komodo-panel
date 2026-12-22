import type { Component } from "vue";
import { GitBranch } from "@/ui/ak-icons";
import type { Types } from "@/api/komodo-client";
import { useListItem, useRead } from "@/lib/hooks";
import type { RequiredResourceComponents } from "../build/bundle-types";
import RepoTable from "./RepoTable.vue";
import RepoTabs from "./RepoTabs.vue";
import RepoState from "./RepoState.vue";
import RepoHeader from "./RepoHeader.vue";
import RepoInfo from "./RepoInfo.vue";
import RepoExecutions from "./RepoExecutions.vue";
import RepoResources from "./RepoResources.vue";
import RepoBatchExecutions from "./RepoBatchExecutions.vue";
import RepoNew from "./RepoNew.vue";
import RepoCopy from "./RepoCopy.vue";
import RepoDelete from "./RepoDelete.vue";
import RefreshRepoCache from "./RefreshRepoCache.vue";
import { useResourceT } from "../build/use-resource-t";
import { repoStateIntention } from "../build/resource-kit";

export { default as RepoTable } from "./RepoTable.vue";
export { default as RepoTabs } from "./RepoTabs.vue";
export { default as RepoState } from "./RepoState.vue";
export { default as RepoHeader } from "./RepoHeader.vue";
export { default as RepoInfo } from "./RepoInfo.vue";
export { default as RepoExecutions } from "./RepoExecutions.vue";
export { default as RepoResources } from "./RepoResources.vue";
export { default as RepoBatchExecutions } from "./RepoBatchExecutions.vue";
export { default as RepoNew } from "./RepoNew.vue";
export { default as RepoCopy } from "./RepoCopy.vue";
export { default as RepoDelete } from "./RepoDelete.vue";
export { default as RepoConfig } from "./RepoConfig.vue";
export { default as RefreshRepoCache } from "./RefreshRepoCache.vue";

/** The Repo list item lookup shared by every Repo component. */
export function useRepo(
  id: string | undefined,
  useName?: boolean,
  refetchInterval?: number | false,
) {
  return useListItem("Repo", id, useName, refetchInterval) as
    | Types.RepoListItem
    | undefined;
}

/** The full Repo (config + info), polled while its page is open. */
export function useFullRepo(id: string) {
  return useRead("GetRepo", { repo: id }, { refetchInterval: 30_000 }).data;
}

/** The Repo action state (`cloning` / `pulling` / `building`), polled at 5s. */
export function useRepoActionState(id: string) {
  return useRead("GetRepoActionState", { repo: id }, { refetchInterval: 5_000 }).data;
}

/** All Repo list items (the Recent / dashboard / omni-search lists). */
export function useRepos(query?: {
  terms?: string[];
  limit?: number;
  refetchInterval?: number;
}) {
  const data = useRead(
    "ListRepos",
    {
      query: { terms: query?.terms },
      limit: query?.limit,
    } as never,
    { refetchInterval: query?.refetchInterval },
  ).data;
  return (data.value as Types.RepoListItem[] | undefined) ?? [];
}

/**
 * The Repo resource's component bundle, consumed by the generic resources
 * registry (`@/resources/index.ts`) and by `ResourcePage`.
 */
export const RepoComponents = {
  useListItem: useRepo,
  useFull: useFullRepo,
  useResourceLinks: (repo: Types.Repo | undefined) =>
    repo?.config?.links ?? undefined,

  useDashboardSummaryData: () => {
    const summary = useRead(
      "GetReposSummary",
      {},
      { refetchInterval: 10_000 },
    ).data;
    const value = summary.value as Types.GetReposSummaryResponse | undefined;
    return [
      { title: "Ok", intention: "Good", value: value?.ok ?? 0 },
      {
        title: "Pulling",
        intention: "Warning",
        value: (value?.cloning ?? 0) + (value?.pulling ?? 0),
      },
      { title: "Failed", intention: "Critical", value: value?.failed ?? 0 },
      { title: "Unknown", intention: "Unknown", value: value?.unknown ?? 0 },
    ];
  },

  Description: {
    setup() {
      const t = useResourceT();
      return () => t("resources.repo.description");
    },
  } as unknown as Component,

  /** The resource's own page icon. */
  Icon: GitBranch as Component,

  New: RepoNew,
  Copy: RepoCopy,
  Delete: RepoDelete,
  BatchExecutions: RepoBatchExecutions,
  Table: RepoTable,
  State: RepoState,
  Config: RepoTabs,

  /** Own Config/Alerts/Updates tabs; ResourcePage skips its outer body tabs. */
  ownsBodyTabs: true,
  Executions: RepoExecutions,
  RefreshCache: RefreshRepoCache,
  Info: RepoInfo,
  Header: RepoHeader,
  Resources: RepoResources,

  stateIntention: repoStateIntention,
} as unknown as RequiredResourceComponents;

export default RepoComponents;
