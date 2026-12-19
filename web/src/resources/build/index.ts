import type { Component } from "vue";
import { Hammer } from "lucide-vue-next";
import type { Types } from "@/api/komodo-client";
import { useListItem, useRead } from "@/lib/hooks";
import type { RequiredResourceComponents } from "./bundle-types";
import BuildExecutions from "./BuildExecutions.vue";
import BuildInfo from "./BuildInfo.vue";
import BuildState from "./BuildState.vue";
import BuildStats from "./BuildStats.vue";
import BuildTable from "./BuildTable.vue";
import BuildTabs from "./BuildTabs.vue";
import BuildVersions from "./BuildVersions.vue";
import RefreshBuildCache from "./RefreshBuildCache.vue";
import { useResourceT } from "./use-resource-t";
import { buildStateIntention, getRunUpdateQuery } from "./resource-kit";

export { default as BuildConfig } from "./BuildConfig.vue";
export { default as BuildExecutions } from "./BuildExecutions.vue";
export { default as BuildInfo } from "./BuildInfo.vue";
export { default as BuildState } from "./BuildState.vue";
export { default as BuildStats } from "./BuildStats.vue";
export { default as BuildTable } from "./BuildTable.vue";
export { default as BuildTabs } from "./BuildTabs.vue";
export { default as BuildVersions } from "./BuildVersions.vue";
export { default as BuildDeployments } from "./BuildDeployments.vue";
export { default as RefreshBuildCache } from "./RefreshBuildCache.vue";
export * from "./resource-kit";

/** The Build list item lookup shared by every Build component. */
export function useBuild(
  id: string | undefined,
  useName?: boolean,
  refetchInterval?: number | false,
) {
  return useListItem("Build", id, useName, refetchInterval) as
    | Types.BuildListItem
    | undefined;
}

/** The full Build (config + info), polled while its page is open. */
export function useFullBuild(id: string) {
  return useRead(
    "GetBuild",
    { build: id },
    { refetchInterval: 30_000 },
  ).data;
}

/**
 * The Build resource's component bundle, consumed by the generic
 * resources registry (`@/resources/index.ts`) and by `ResourcePage`.
 */
export const BuildComponents = {
  useListItem: useBuild,
  useFull: useFullBuild,

  useResourceLinks: (build: Types.Build | undefined) =>
    build?.config?.links ?? undefined,

  useDashboardSummaryData: () => {
    const summary = useRead(
      "GetBuildsSummary",
      {},
      { refetchInterval: 10_000 },
    ).data;
    return [
      { title: "Ok", intention: "Good", value: summary.value?.ok ?? 0 },
      { title: "Building", intention: "Warning", value: summary.value?.building ?? 0 },
      { title: "Failed", intention: "Critical", value: summary.value?.failed ?? 0 },
      { title: "Unknown", intention: "Unknown", value: summary.value?.unknown ?? 0 },
    ];
  },

  Description: {
    setup() {
      const t = useResourceT();
      return () => t("resources.build.description");
    },
  } as unknown as Component,

  /** The resource's own page icon. */
  Icon: Hammer as Component,

  Table: BuildTable,
  State: BuildState,
  Config: BuildTabs,
  Executions: BuildExecutions,
  RefreshCache: RefreshBuildCache,
  Info: BuildInfo,
  Versions: BuildVersions,
  Stats: BuildStats,

  /** The "Last build" log block used by the Info tab. */
  useLatestRun: (id: string) => {
    const updates = useRead("ListUpdates", {
      query: getRunUpdateQuery({ type: "Build", id }, "RunBuild" as never),
      page: 0,
    }).data;
    const lastId = updates.value?.updates?.[0]?.id;
    return useRead(
      "GetUpdate",
      { id: lastId ?? "" },
      { enabled: !!lastId },
    ).data;
  },

  stateIntention: buildStateIntention,
} satisfies RequiredResourceComponents;

export default BuildComponents;
