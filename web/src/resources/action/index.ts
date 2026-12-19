/**
 * Action resource entry point: shared hooks + the `ActionComponents` map,
 * ported from `komodo-main/ui/src/resources/action/index.tsx`.
 *
 * An Action is a TypeScript script run by Deno with the pre-initialised
 * `komodo` client; its state is the last run's (`Ok` / `Running` /
 * `Failed`), and its only execution is `RunAction`.
 */
import type { Component } from "vue";
import { Play } from "lucide-vue-next";
import type { Types } from "@/api/komodo-client";
import { useListItem, useRead } from "@/lib/hooks";
import ActionBatchExecutions from "./ActionBatchExecutions.vue";
import ActionConfig from "./ActionConfig.vue";
import ActionExecutions from "./ActionExecutions.vue";
import ActionHeader from "./ActionHeader.vue";
import ActionLastRun from "./ActionLastRun.vue";
import ActionNew from "./ActionNew.vue";
import ActionState from "./ActionState.vue";
import ActionTable from "./ActionTable.vue";
import type { RequiredResourceComponents } from "@/resources/procedure/bundle-types";
import { actionStateIntention } from "@/resources/procedure/procedure-lib";
import { useResourceT } from "./resource-kit";

export { default as ActionBatchExecutions } from "./ActionBatchExecutions.vue";
export { default as ActionConfig } from "./ActionConfig.vue";
export { default as ActionExecutions } from "./ActionExecutions.vue";
export { default as ActionHeader } from "./ActionHeader.vue";
export { default as ActionLastRun } from "./ActionLastRun.vue";
export { default as ActionNew } from "./ActionNew.vue";
export { default as ActionState } from "./ActionState.vue";
export { default as ActionTable } from "./ActionTable.vue";

/** The Action list item lookup shared by every Action component. */
export function useAction(
  id: string | undefined,
  useName?: boolean,
  refetchInterval?: number | false,
) {
  return useListItem("Action", id, useName, refetchInterval) as
    | Types.ActionListItem
    | undefined;
}

/** The full Action (config + file contents), polled while its page is open. */
export function useFullAction(id: string) {
  return useRead("GetAction", { action: id }, { refetchInterval: 30_000 })
    .data;
}

/** Every Action, for the list page and the pickers. */
export function useActions() {
  return useRead("ListActions", {}, { refetchInterval: 15_000 }).data;
}

/**
 * The Action resource's component bundle, consumed by the generic
 * resources registry (`@/resources/index.ts`) and by `ResourcePage`.
 */
export const ActionComponents = {
  useListItem: useAction,
  useFull: useFullAction,

  useResourceLinks: () => undefined,

  useDashboardSummaryData: () => {
    const summary = useRead("GetActionsSummary", {}, {
      refetchInterval: 10_000,
    }).data;
    return [
      { title: "Ok", intention: "Good", value: summary.value?.ok ?? 0 },
      {
        title: "Running",
        intention: "Warning",
        value: summary.value?.running ?? 0,
      },
      {
        title: "Failed",
        intention: "Critical",
        value: summary.value?.failed ?? 0,
      },
      {
        title: "Unknown",
        intention: "Unknown",
        value: summary.value?.unknown ?? 0,
      },
    ];
  },

  Description: {
    setup() {
      const t = useResourceT();
      return () => t("resources.action.description");
    },
  } as unknown as Component,

  Icon: Play as Component,
  New: ActionNew,
  BatchExecutions: ActionBatchExecutions,
  Table: ActionTable,
  State: ActionState,
  Config: ActionConfig,
  Header: ActionHeader,
  Executions: ActionExecutions,
  LastRun: ActionLastRun,
  stateIntention: actionStateIntention,
} satisfies RequiredResourceComponents;

export default ActionComponents;
