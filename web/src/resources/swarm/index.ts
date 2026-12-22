/**
 * Swarm resource component registry (`SwarmComponents`).
 *
 * Mirrors `komodo-main/ui/src/resources/swarm/index.tsx`: the same keys the
 * shared resource engine expects, so `/swarms` and `/swarms/:id` render without
 * any Swarm-specific page code.
 */
import { computed, defineComponent, h, type Component, type ComputedRef } from "vue";
import { Network } from "@/ui/ak-icons";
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
import { intentionTone } from "@/components/swarm/tone";
import { StatusBadge } from "@/ui";
import { useSwarm, useFullSwarm } from "@/resources/swarm/use-swarm";

const { t } = useI18n();

/**
 * `defineComponent` returns a `Component`, whose union type does not declare
 * `displayName`; the registry guard tests key off the `X.displayName` marker,
 * so the assignment stays and only its target type is widened.
 */
type NamedComponent = Component & { displayName?: string };

/**
 * The Swarm `Icon` component: a Network glyph tinted by the Swarm's state.
 *
 * The lookup runs in `setup`, which executes exactly once per mounted icon.
 * A plain function component would re-run `useSwarm` (and therefore its
 * `useRead("ListSwarms")` observer, `watch` and cache subscription) on every
 * render; that sync watch writes reactive state while the render effect is
 * running, which re-triggers the render and freezes the page. Same reasoning
 * as `lib/list-item-lookup.ts`.
 */
const SwarmIcon: NamedComponent = defineComponent({
  name: "SwarmIcon",
  props: {
    id: { type: String, default: undefined },
    size: { type: [Number, String], default: 16 },
    noColor: { type: Boolean, default: false },
  },
  setup(props) {
    const swarm = useSwarm(props.id);
    return () => {
      const state = swarm.value?.info.state;
      return h(Network as Component, {
        size: props.size ?? 16,
        color: props.noColor
          ? undefined
          : state
            ? swarmIntentionColor(swarmStateIntention(state))
            : "var(--muted)",
        "stroke-width": 1.8,
      });
    };
  },
});
SwarmIcon.displayName = "SwarmIcon";

/** The state badge for a Swarm row. */
const SwarmState: NamedComponent = defineComponent({
  name: "SwarmState",
  props: { id: { type: String, required: true } },
  setup(props) {
    const swarm = useSwarm(props.id);
    const state = computed(() => swarm.value?.info.state);
    return () =>
      h(StatusBadge, {
        label: state.value ?? "",
        tone: intentionTone(swarmStateIntention(state.value)),
      });
  },
});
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
