/**
 * Deployment resource component registry (`DeploymentComponents`).
 *
 * Mirrors `komodo-main/ui/src/resources/deployment/index.tsx`: every key the
 * generic resource engine expects, so `/deployments` and `/deployments/:id`
 * render without Deployment-specific page code.
 */
import { computed, defineComponent, h, type Component, type ComputedRef } from "vue";
import { Rocket } from "@/ui/ak-icons";
import { Types } from "@/api/komodo-client";
import type { DeploymentListItem } from "@/api/komodo-client/types";
import { useListItem, useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import type { RequiredResourceComponents } from "@/resources/deployment/bundle-types";
import { deploymentStateIntention, deploymentIntentionColor } from "@/resources/deployment/deployment-color";
import { fmtDeploymentImage } from "@/resources/deployment/docker-image";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import {
  useDeployment,
  useFullDeployment,
  useDeploymentActionState,
} from "@/resources/deployment/use-deployment";
import DeploymentTable from "@/resources/deployment/DeploymentTable.vue";
import DeploymentTabs from "@/resources/deployment/DeploymentTabs.vue";
import DeploymentHeader from "@/resources/deployment/DeploymentHeader.vue";
import DeploymentState from "@/resources/deployment/DeploymentState.vue";
import DeploymentExecutions from "@/resources/deployment/DeploymentExecutions.vue";
import DeploymentBatchExecutions from "@/resources/deployment/DeploymentBatchExecutions.vue";
import DeploymentNew from "@/resources/deployment/DeploymentNew.vue";
import DeploymentUpdateAvailable from "@/resources/deployment/DeploymentUpdateAvailable.vue";
import DeploymentInspectSection from "@/resources/deployment/DeploymentInspectSection.vue";
import DeploymentStatsSection from "@/resources/deployment/DeploymentStatsSection.vue";
import DeploymentTasks from "@/resources/deployment/DeploymentTasks.vue";

const { t } = useI18n();

/**
 * `defineComponent` returns a `Component`, whose union type does not declare
 * `displayName`; the guard tests key off the `X.displayName` marker, so the
 * assignment stays and only its target type is widened.
 */
type NamedComponent = Component & { displayName?: string };

/** The Deployment `Icon`: a Rocket glyph tinted by the deployment's state. */
const DeploymentIcon: Component = (props: {
  id?: string;
  size?: number | string;
  noColor?: boolean;
}) => {
  const info = useListItem("Deployment", props.id)?.info;
  return h(Rocket, {
    size: typeof props.size === "number" ? props.size : 16,
    color: props.noColor
      ? undefined
      : info?.state
        ? deploymentIntentionColor(deploymentStateIntention(info.state, info.update_available))
        : "var(--muted)",
    "stroke-width": 1.8,
  });
};
DeploymentIcon.displayName = "DeploymentIcon";

/** Dashboard summary cards (`GetDeploymentsSummary`). */
function useDeploymentSummary(): ComputedRef<
  Array<{ title: string; intention: string; value: number }>
> {
  const summary = useRead("GetDeploymentsSummary", () => ({}), {
    refetchInterval: 10_000,
  });
  return computed(() => {
    const data = summary.data.value;
    const running = data?.running ?? 0;
    const stopped = data?.stopped ?? 0;
    const unhealthy = data?.unhealthy ?? 0;
    const unknown = data?.unknown ?? 0;
    const notDeployed = data?.not_deployed ?? 0;
    const all = [running, stopped, unhealthy, unknown];
    const cards: Array<{ title: string; intention: string; value: number }> = [];
    if (all.every((item) => item === 0)) {
      cards.push({
        title: t("dashboard.statusStopped"),
        intention: "Neutral",
        value: notDeployed,
      });
    }
    cards.push(
      { title: t("dashboard.statusRunning"), intention: "Good", value: running },
      { title: t("dashboard.statusStopped"), intention: "Warning", value: stopped },
      { title: t("dashboard.statusUnhealthy"), intention: "Critical", value: unhealthy },
      { title: t("dashboard.statusUnknown"), intention: "Unknown", value: unknown },
    );
    return cards;
  });
}

/** The "action state" chip the header shows while an execution runs. */
const DeploymentActionStateBadge: NamedComponent = defineComponent({
  name: "DeploymentActionStateBadge",
  props: { id: { type: String, required: true } },
  setup(props) {
    const actionState = useDeploymentActionState(props.id);
    const labels = computed<string[]>(() => {
      const state = actionState.data.value;
      if (!state) return [];
      const active: string[] = [];
      if (state.deploying) active.push(t("deployment.executions.deploy"));
      if (state.pulling) active.push(t("deployment.executions.pullImage"));
      if (state.updating) active.push(t("deployment.executions.redeploy"));
      if (state.starting) active.push(t("deployment.executions.start"));
      if (state.restarting) active.push(t("deployment.executions.restart"));
      if (state.pausing) active.push(t("deployment.executions.pause"));
      if (state.unpausing) active.push(t("deployment.executions.unpause"));
      if (state.stopping) active.push(t("deployment.executions.stop"));
      if (state.destroying) active.push(t("deployment.executions.destroy"));
      if (state.renaming) active.push(t("common.saved"));
      return active;
    });
    return () => {
      if (!labels.value.length) return null;
      return h(
        "span",
        { class: "pill warn sm", title: labels.value.join(", ") },
        labels.value.join(", "),
      );
    };
  },
});
DeploymentActionStateBadge.displayName = "DeploymentActionStateBadge";

/**
 * `Info.DeployTarget`: the Swarm (preferred) or Server the deployment runs
 * on, matching `komodo-main/ui/src/resources/deployment/index.tsx`.
 */
const DeploymentDeployTarget: NamedComponent = defineComponent({
  name: "DeploymentDeployTarget",
  props: { id: { type: String, required: true } },
  setup(props) {
    const deployment = useDeployment(props.id);
    return () => {
      const info = deployment.value?.info;
      if (info?.swarm_id) {
        return h(ResourceLink, { type: "Swarm", id: info.swarm_id });
      }
      if (info?.server_id) {
        return h(ResourceLink, { type: "Server", id: info.server_id });
      }
      return h("span", { class: "muted" }, t("common.unknown"));
    };
  },
});
DeploymentDeployTarget.displayName = "DeploymentDeployTarget";

/**
 * `Info.Image`: the linked Build when the deployment builds its image,
 * otherwise the configured image name.
 */
const DeploymentImage: NamedComponent = defineComponent({
  name: "DeploymentImage",
  props: { id: { type: String, required: true } },
  setup(props) {
    const deployment = useDeployment(props.id);
    const full = useFullDeployment(props.id);
    return () => {
      const info = deployment.value?.info;
      if (info?.build_id) {
        return h(ResourceLink, { type: "Build", id: info.build_id });
      }
      const config = full.value?.config;
      const configured =
        config?.image?.type === "Image" ? config.image.params.image : undefined;
      return h(
        "span",
        { class: "deploy-image" },
        fmtDeploymentImage(info?.image, configured, false) || t("common.na"),
      );
    };
  },
});
DeploymentImage.displayName = "DeploymentImage";

export const DeploymentComponents = {
  useListItem: (id, useName, refetchInterval) => useDeployment(id, useName ?? false, refetchInterval),
  useFull: useFullDeployment,

  /** The quick links shown in the resource header. */
  useResourceLinks: (deployment: { config?: Types.DeploymentConfig } | undefined) =>
    deployment?.config?.links,

  useDashboardSummaryData: useDeploymentSummary,

  Description: () => t("resources.deployment.description"),

  Table: DeploymentTable,

  Icon: DeploymentIcon,

  State: DeploymentState,

  ResourcePageHeader: DeploymentHeader,

  New: DeploymentNew,

  BatchExecutions: DeploymentBatchExecutions,

  Info: {
    DeployTarget: DeploymentDeployTarget,
    Image: DeploymentImage,
    State: DeploymentActionStateBadge,
    UpdateAvailable: DeploymentUpdateAvailable,
    Inspect: DeploymentInspectSection,
    Stats: DeploymentStatsSection,
    Tasks: DeploymentTasks,
  },

  /** One component renders the whole button group. */
  Executions: DeploymentExecutions,

  Config: DeploymentTabs,

  /** Own Config/Alerts/Updates tabs; ResourcePage skips its outer body tabs. */
  ownsBodyTabs: true,
} satisfies RequiredResourceComponents;

export {
  DeploymentTable,
  DeploymentTabs,
  DeploymentHeader,
  DeploymentState,
  DeploymentExecutions,
  DeploymentBatchExecutions,
  DeploymentNew,
  DeploymentUpdateAvailable,
  DeploymentInspectSection,
  DeploymentStatsSection,
  DeploymentTasks,
  DeploymentIcon,
  DeploymentActionStateBadge,
  useDeploymentSummary,
};

export {
  useDeployments,
  useFullDeployments,
  useDeployment,
  useFullDeployment,
  useDeploymentActionState,
  useDeploymentContainer,
  deploymentContainerName,
} from "@/resources/deployment/use-deployment";

export { deploymentStateIntention, deploymentIntentionColor } from "@/resources/deployment/deployment-color";

export type { DeploymentListItem };
