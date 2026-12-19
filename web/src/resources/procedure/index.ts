/**
 * Procedure resource entry point: shared hooks + the `ProcedureComponents`
 * map, ported from `komodo-main/ui/src/resources/procedure/index.tsx`.
 *
 * A Procedure has no list item `Info` beyond its stages / state / schedule,
 * so the "Info" tab of the generic resource page is left to the header
 * (`ProcedureHeader`) and the table (`ProcedureTable`).
 */
import type { Component } from "vue";
import { ListOrdered } from "lucide-vue-next";
import type { Types } from "@/api/komodo-client";
import { useListItem, useRead } from "@/lib/hooks";
import type { RequiredResourceComponents } from "./bundle-types";
import ProcedureConfig from "./config/ProcedureConfig.vue";
import ProcedureBatchExecutions from "./ProcedureBatchExecutions.vue";
import ProcedureExecutions from "./ProcedureExecutions.vue";
import ProcedureHeader from "./ProcedureHeader.vue";
import ProcedureNew from "./ProcedureNew.vue";
import ProcedureState from "./ProcedureState.vue";
import ProcedureTable from "./ProcedureTable.vue";
import { procedureStateIntention } from "./procedure-lib";
import { useResourceT } from "./resource-kit";

export { default as ProcedureConfig } from "./config/ProcedureConfig.vue";
export { default as ProcedureStageExecutions } from "./config/ProcedureStageExecutions.vue";
export { default as ProcedureStage } from "./config/ProcedureStage.vue";
export { default as ProcedureExecutionEditor } from "./config/ExecutionEditor.vue";
export { default as ExecutionSelector } from "./config/ExecutionSelector.vue";
export { default as ProcedureBatchExecutions } from "./ProcedureBatchExecutions.vue";
export { default as ProcedureExecutions } from "./ProcedureExecutions.vue";
export { default as ProcedureHeader } from "./ProcedureHeader.vue";
export { default as ProcedureNew } from "./ProcedureNew.vue";
export { default as ProcedureState } from "./ProcedureState.vue";
export { default as ProcedureTable } from "./ProcedureTable.vue";
export * from "./procedure-lib";

/** The Procedure list item lookup shared by every Procedure component. */
export function useProcedure(
  id: string | undefined,
  useName?: boolean,
  refetchInterval?: number | false,
) {
  return useListItem("Procedure", id, useName, refetchInterval) as
    | Types.ProcedureListItem
    | undefined;
}

/** The full Procedure (config + info), polled while its page is open. */
export function useFullProcedure(id: string) {
  return useRead("GetProcedure", { procedure: id }, { refetchInterval: 30_000 })
    .data;
}

/** Every Procedure, for the list page and the pickers. */
export function useProcedures() {
  return useRead("ListProcedures", {}, { refetchInterval: 15_000 }).data;
}

/**
 * The Procedure resource's component bundle, consumed by the generic
 * resources registry (`@/resources/index.ts`) and by `ResourcePage`.
 */
export const ProcedureComponents = {
  useListItem: useProcedure,
  useFull: useFullProcedure,

  useResourceLinks: () => undefined,

  useDashboardSummaryData: () => {
    const summary = useRead("GetProceduresSummary", {}, {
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
      return () => t("resources.procedure.description");
    },
  } as unknown as Component,

  Icon: ListOrdered as Component,
  New: ProcedureNew,
  BatchExecutions: ProcedureBatchExecutions,
  Table: ProcedureTable,
  State: ProcedureState,
  Config: ProcedureConfig,
  Header: ProcedureHeader,
  Executions: ProcedureExecutions,
  stateIntention: procedureStateIntention,
} satisfies RequiredResourceComponents;

export default ProcedureComponents;
