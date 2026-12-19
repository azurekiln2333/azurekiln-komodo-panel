/**
 * Alerter resource entry point: shared hooks + the `AlerterComponents` map.
 *
 * Ported from `resources/alerter/index.tsx`. An Alerter's state is its
 * `enabled` flag, and its only execution is `TestAlerter` (the panel also
 * exposes the custom `SendAlert` from the Alerts page).
 */
import { h, type Component } from "vue";
import { useListItem, useRead } from "@/lib/hooks";
import { Types } from "@/api/komodo-client";
import AlerterTable from "./AlerterTable.vue";
import AlerterConfig from "./AlerterConfig.vue";
import AlerterHeader from "./AlerterHeader.vue";
import AlerterIcon from "./AlerterIcon.vue";
import AlerterNew from "./AlerterNew.vue";
import AlerterDescription from "./AlerterDescription";
import TestAlerter from "./TestAlerter.vue";
import type { RequiredResourceComponents } from "@/resources/shared/types";

/**
 * The Alerter list item lookup shared by every Alerter component. Items are
 * fetched through the batched per-type cache, so several lookups on one page
 * collapse into one `ListAlerters` call.
 */
export function useAlerter(
  id: string | undefined,
  useName?: boolean,
  refetchInterval?: number | false,
) {
  return useListItem("Alerter", id, useName, refetchInterval) as
    | Types.AlerterListItem
    | undefined;
}

export function useFullAlerter(id: string) {
  return useRead("GetAlerter", { alerter: id }, { refetchInterval: 30_000 }).data;
}

/** The `enabled` flag of an Alerter, as its state badge. */
const AlerterState: Component = (props: { id: string }) => {
  const alerter = useAlerter(props.id);
  const enabled = !!alerter?.info?.enabled;
  return h(
    "span",
    { class: "status-badge", "data-intent": enabled ? "Good" : "Critical" },
    enabled ? "Enabled" : "Disabled",
  );
};
AlerterState.displayName = "AlerterState";

export const AlerterComponents: RequiredResourceComponents<
  Types.AlerterConfig,
  undefined,
  Types.AlerterListItemInfo
> = {
  useListItem: useAlerter,
  useFull: (id: string) => useFullAlerter(id).value,
  useResourceLinks: () => undefined,
  useDashboardSummaryData: () => {
    const summary = useRead("GetAlertersSummary", {}, { refetchInterval: 10_000 }).data.value;
    return [{ title: "Total", intention: "Good", value: summary?.total ?? 0 }];
  },
  Description: AlerterDescription,
  New: AlerterNew,
  Table: AlerterTable,
  Icon: AlerterIcon,
  State: AlerterState,
  Config: AlerterConfig,
  Info: { Default: AlerterHeader },
  Executions: {
    TestAlerter,
  },
};
