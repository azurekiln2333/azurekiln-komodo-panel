/**
 * Builder resource entry point: shared hooks + the `BuilderComponents` map.
 *
 * Ported from `resources/builder/index.tsx`. A Builder has no `Info`
 * section of its own beyond its type / instance type, and no executions:
 * it is the target of Builds, not a runnable resource.
 */
import { useListItem, useRead } from "@/lib/hooks";
import { Types } from "@/api/komodo-client";
import BuilderTable from "./BuilderTable.vue";
import BuilderConfig from "./BuilderConfig.vue";
import BuilderHeader from "./BuilderHeader.vue";
import BuilderIcon from "./BuilderIcon.vue";
import BuilderNew from "./BuilderNew.vue";
import BuilderInstanceType from "./BuilderInstanceType.vue";
import BuilderDescription from "./BuilderDescription";
import type { RequiredResourceComponents } from "@/resources/shared/types";

export function useBuilder(
  id: string | undefined,
  useName?: boolean,
  refetchInterval?: number | false,
) {
  return useListItem("Builder", id, useName, refetchInterval) as
    | Types.BuilderListItem
    | undefined;
}

export function useFullBuilder(id: string) {
  return useRead("GetBuilder", { builder: id }, { refetchInterval: 30_000 }).data;
}

/** The typed params of a Builder config, by its `type` tag. */
export function builderParams(id: string) {
  return useFullBuilder(id).value?.config?.params as
    | Types.AwsBuilderConfig
    | Types.ServerBuilderConfig
    | Types.UrlBuilderConfig
    | undefined;
}

export const BuilderComponents: RequiredResourceComponents<
  Types.BuilderConfig,
  undefined,
  Types.BuilderListItemInfo
> = {
  useListItem: useBuilder,
  useFull: (id: string) => useFullBuilder(id).value,
  useResourceLinks: () => undefined,
  useDashboardSummaryData: () => {
    const summary = useRead("GetBuildersSummary", {}, { refetchInterval: 10_000 }).data.value;
    return [{ title: "Total", intention: "Good", value: summary?.total ?? 0 }];
  },
  Description: BuilderDescription,
  New: BuilderNew,
  Table: BuilderTable,
  Icon: BuilderIcon,
  Config: BuilderConfig,
  ResourcePageHeader: BuilderHeader,
  Info: {
    InstanceType: BuilderInstanceType,
  },
  Executions: {},
};

