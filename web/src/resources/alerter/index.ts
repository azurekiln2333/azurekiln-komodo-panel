/**
 * Alerter resource entry point: shared hooks + the `AlerterComponents` map.
 *
 * Ported from `resources/alerter/index.tsx`. An Alerter's state is its
 * `enabled` flag, and its only execution is `TestAlerter` (the panel also
 * exposes the custom `SendAlert` from the Alerts page).
 */
import { computed, defineComponent, h, type Component } from "vue";
import { useListItem, useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { StatusBadge } from "@/ui";
import { Types } from "@/api/komodo-client";
import AlerterTable from "./AlerterTable.vue";
import AlerterConfig from "./AlerterConfig.vue";
import AlerterHeader from "./AlerterHeader.vue";
import AlerterIcon from "./AlerterIcon.vue";
import AlerterNew from "./AlerterNew.vue";
import AlerterDescription from "./AlerterDescription";
import TestAlerter from "./TestAlerter.vue";
import type { RequiredResourceComponents } from "@/resources/shared/types";

const { t } = useI18n();

/**
 * `defineComponent` returns a `Component`, whose union type does not declare
 * `displayName`; the guard tests key off the `X.displayName` marker, so the
 * assignment stays and only its target type is widened.
 */
type NamedComponent = Component & { displayName?: string };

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
const AlerterState: NamedComponent = defineComponent({
  name: "AlerterState",
  props: { id: { type: String, required: true } },
  setup(props) {
    // `useAlerter` is a synchronous cache lookup: a snapshot in setup would
    // stay undefined on a cold load and read "Disabled" forever. Wrap it in
    // computed so the badge re-reads the cache when the list lands.
    const alerter = computed(() => useAlerter(props.id));
    return () => {
      const info = alerter.value?.info;
      if (!info) {
        return h(StatusBadge, { label: t("common.loading"), tone: "unknown" });
      }
      const enabled = !!info.enabled;
      return h(StatusBadge, {
        label: enabled ? t("common.enabled") : t("common.disabled"),
        tone: enabled ? "running" : "error",
      });
    };
  },
});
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
  ResourcePageHeader: AlerterHeader,
  Executions: {
    TestAlerter,
  },
};
