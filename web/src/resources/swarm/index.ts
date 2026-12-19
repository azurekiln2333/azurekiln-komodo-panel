/**
 * Swarm resource component registry (`SwarmComponents`).
 *
 * Mirrors `komodo-main/ui/src/resources/swarm/index.tsx`: the same keys the
 * shared resource engine expects, so `/swarms` and `/swarms/:id` render without
 * any Swarm-specific page code.
 */
import { computed, h, type Component, type ComputedRef } from "vue";
import { Network } from "lucide-vue-next";
import type { SwarmListItem } from "@/api/komodo-client/types";
import { useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import type { RequiredResourceComponents } from "@/resources/shared/types";
import SwarmTable from "@/resources/swarm/SwarmTable.vue";
import SwarmTabs from "@/resources/swarm/SwarmTabs.vue";
import JoinSwarmModal from "@/components/swarm/JoinSwarmModal.vue";
import {
  SwarmNodesHeaderInfo,
  SwarmStacksHeaderInfo,
  SwarmServicesHeaderInfo,
  SwarmTasksHeaderInfo,
  SwarmConfigsHeaderInfo,
  SwarmSecretsHeaderInfo,
} from "@/resources/swarm/header-info";
import { swarmStateIntention, swarmIntentionColor } from "@/components/swarm/color";
import { useSwarm, useFullSwarm } from "@/resources/swarm/use-swarm";

const { t } = useI18n();

/** The Swarm `Icon` component: a Network glyph tinted by the Swarm's state. */
const SwarmIcon: Component = (props: {
  id?: string;
  size?: number | string;
  noColor?: boolean;
}) => {
  const swarm = useSwarm(props.id);
  const color = computed(() =>
    props.noColor
      ? undefined
      : swarm.value?.info.state
        ? swarmIntentionColor(swarmStateIntention(swarm.value.info.state))
        : "var(--muted)",
  );
  return h(Network as Component, {
    size: props.size ?? 16,
    color: color.value,
    "stroke-width": 1.8,
  });
};
SwarmIcon.displayName = "SwarmIcon";

/** The state badge for a Swarm row. */
const SwarmState: Component = (props: { id: string }) => {
  const swarm = useSwarm(props.id);
  return h(
    "span",
    {
      class: "status-badge",
      "data-intent": swarmStateIntention(swarm.value?.info.state),
    },
    swarm.value?.info.state ?? "",
  );
};
SwarmState.displayName = "SwarmState";

/** Dashboard summary cards (`GetSwarmsSummary`). */
function useSwarmSummary(): ComputedRef<Array<{ title: string; intention: string; value: number }>> {
  const summary = useRead("GetSwarmsSummary", () => ({}), { refetchInterval: 10_000 });
  return computed(() => {
    const data = summary.data.value;
    return [
      { title: t("swarm.summary.healthy"), intention: "Good", value: data?.healthy ?? 0 },
      {
        title: t("swarm.summary.unhealthy"),
        intention: "Critical",
        value: (data?.unhealthy ?? 0) + (data?.down ?? 0),
      },
      { title: t("swarm.summary.unknown"), intention: "Unknown", value: data?.unknown ?? 0 },
    ];
  });
}

export const SwarmComponents = {
  useListItem: useSwarm,
  useFull: useFullSwarm,

  /** The quick links shown in the resource header. */
  useResourceLinks: (swarm: SwarmListItem | undefined) =>
    (swarm as { config?: { links?: unknown } } | undefined)?.config?.links,

  useDashboardSummaryData: useSwarmSummary,

  Description: () => t("resources.swarm.description"),

  Table: SwarmTable,

  Icon: SwarmIcon,

  State: SwarmState,

  Info: {
    Join: JoinSwarmModal,
    Nodes: SwarmNodesHeaderInfo,
    Stacks: SwarmStacksHeaderInfo,
    Services: SwarmServicesHeaderInfo,
    Tasks: SwarmTasksHeaderInfo,
    Configs: SwarmConfigsHeaderInfo,
    Secrets: SwarmSecretsHeaderInfo,
  },

  /** Swarm executions are Docker-level: they live on the sub-resources. */
  Executions: {},

  Config: SwarmTabs,
} as unknown as RequiredResourceComponents;

export {
  SwarmTable,
  SwarmTabs,
  SwarmIcon,
  SwarmState,
  useSwarmSummary,
};
export { useSwarm, useFullSwarm };
export type { SwarmListItem };
