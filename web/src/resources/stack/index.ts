/**
 * Stack resource registry (`StackComponents`).
 *
 * Mirrors `komodo-main/ui/src/resources/stack/index.tsx`: the same keys the
 * shared resource engine expects, so `/stacks` and `/stacks/:id` render the
 * Stack table, the Stack tabs and the Stack's executions without any
 * Stack-specific page code.
 */
import { computed, h, type Component } from "vue";
import { Layers } from "@/ui/ak-icons";
import type { StackListItem } from "@/api/komodo-client/types";
import { useListItem, useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import StackTable from "@/resources/stack/StackTable.vue";
import StackTabs from "@/resources/stack/StackTabs.vue";
import StackNew from "@/resources/stack/StackNew.vue";
import StackState from "@/resources/stack/StackState.vue";
import StackHeader from "@/resources/stack/StackHeader.vue";
import StackBatchExecutions from "@/resources/stack/StackBatchExecutions.vue";
import StackUpdateBadge from "@/resources/stack/StackUpdateBadge.vue";
import {
  DeployStack,
  DeployStackIfChanged,
  PullStack,
  StartStopStack,
  PauseUnpauseStack,
  RestartStack,
  DestroyStack,
  CheckStackForUpdate,
  RefreshStackCache,
} from "@/resources/stack/executions";
import { stackSummaryCards } from "@/resources/stack/StackState";
import {
  useStack,
  useFullStack,
  useStacks,
  useStackListItem,
} from "@/resources/stack/use-stack";

const { t } = useI18n();

/** The Stack `Icon` component: a Layers glyph tinted by the Stack's state. */
const StackIcon: Component = (props: { id?: string; size?: number | string }) => {
  const stack = useListItem("Stack", props.id) ?? useListItem("Stack", props.id, true);
  const color = () => {
    const state = stack?.info.state;
    switch (state) {
      case "running":
        return "var(--ok)";
      case "unhealthy":
      case "dead":
      case "down":
        return "var(--danger)";
      case "deploying":
      case "restarting":
      case "removing":
        return "var(--accent)";
      default:
        return "var(--muted)";
    }
  };
  return h(Layers, {
    size: typeof props.size === "number" ? props.size : 16,
    color: color(),
    "stroke-width": 1.8,
  });
};
StackIcon.displayName = "StackIcon";

/** Dashboard summary cards (`GetStacksSummary`). */
function useStackSummary() {
  const summary = useRead("GetStacksSummary", {}, { refetchInterval: 10_000 });
  const cards = computed(() => stackSummaryCards(summary.data.value));
  const labels = computed<Record<string, string>>(() => ({
    down: t("stacks.summary.down"),
    running: t("stacks.summary.running"),
    stopped: t("stacks.summary.stopped"),
    unhealthy: t("stacks.summary.unhealthy"),
    unknown: t("stacks.summary.unknown"),
  }));
  return computed(() =>
    cards.value.map((card) => ({
      title: labels.value[card.key] ?? card.key,
      value: card.value,
      intention:
        card.key === "running"
          ? "Good"
          : card.key === "unhealthy"
            ? "Critical"
            : card.key === "unknown" || card.key === "down"
              ? "Unknown"
              : "Warning",
    })),
  );
}

export const StackComponents = {
  useListItem: useStack,
  useFull: useFullStack,
  useList: useStacks,

  /** The resource links shown in the Stack header: the list item's tags. */
  useResourceLinks: (stack: StackListItem | undefined) => stack?.tags,

  useDashboardSummaryData: useStackSummary,

  Description: () => t("resources.stack.description"),

  Table: StackTable,

  Icon: StackIcon,

  State: StackState,

  Info: {
    State: StackState,
    UpdateAvailable: StackUpdateBadge,
  },

  ResourcePageHeader: StackHeader,

  New: StackNew,

  BatchExecutions: StackBatchExecutions,

  /** The actions card sits right below the page header. */
  executionsFirst: true,

  Executions: {
    DeployStack,
    DeployStackIfChanged,
    PullStack,
    StartStopStack,
    PauseUnpauseStack,
    RestartStack,
    DestroyStack,
    CheckStackForUpdate,
    RefreshStackCache,
  },

  Config: StackTabs,

  /** Own Config/Alerts/Updates tabs; ResourcePage skips its outer body tabs. */
  ownsBodyTabs: true,
} as unknown as Record<string, unknown>;

export {
  StackTable,
  StackTabs,
  StackNew,
  StackState,
  StackHeader,
  StackBatchExecutions,
  StackUpdateBadge,
  StackIcon,
};
export { useStackSummary };
export { useStack, useFullStack, useStacks, useStackListItem };
export type { StackListItem };
