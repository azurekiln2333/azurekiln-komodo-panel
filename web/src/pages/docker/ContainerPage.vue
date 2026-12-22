<script setup lang="ts">
/**
 * Docker container detail page — `/servers/:id/container/:container`.
 *
 * Mirrors `komodo-main/ui/src/pages/docker/container/*`:
 *  - `ListContainers` resolves the container (state, health, ports, links)
 *  - `InspectContainer` feeds the Inspect tab (needs the Server's Inspect)
 *  - `GetContainerLog` / `SearchContainerLog` drive the Log tab
 *  - `TerminalSection` drives the Terminal tab
 *  - `StartContainer` / `RestartContainer` / `PauseContainer` /
 *    `UnpauseContainer` / `StopContainer` / `DestroyContainer`
 *  - `CreateDeploymentFromContainer` turns the live container into a
 *    Deployment in one click (the Deployment then owns its lifecycle)
 */
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import {
  Info,
  Layers,
  Pause,
  Play,
  RefreshCcw,
  Square,
  Terminal as TerminalIcon,
  Trash2,
} from "@/ui/ak-icons";
import { Types } from "@/api/komodo-client";
import { useExecute, usePermissions, useRead, useSetTitle, useWrite } from "@/lib/hooks";
import { fmtContainerState } from "@/lib/formatting";
import { containerStateIntention } from "@/lib/color";
import type { ColorIntention } from "@/lib/color";
import { toast } from "@/lib/toast";
import { useI18n } from "@/i18n";
import {
  Breadcrumbs,
  Button,
  ConfirmModal,
  DataTable,
  InfoCard,
  Modal,
  PageFrame,
  PageGuard,
  SectionCard,
  Segmented,
  StatusBadge,
  Switch,
  Tabs,
  type DataTableColumn,
  type StatusTone,
  type TabItem,
} from "@/ui";
import DockerLink from "@/components/docker/DockerLink.vue";
import ContainerPorts from "@/components/docker/ContainerPorts.vue";
import LabelsSection from "@/components/docker/LabelsSection.vue";
import LogViewer from "@/components/common/LogViewer.vue";
import InspectSection from "@/components/common/InspectSection.vue";
import TerminalSection from "@/components/terminal/TerminalSection.vue";
import { useServer } from "@/resources/server/hooks";
import { useDockerText } from "./docker-text";

defineOptions({ name: "ContainerPage" });

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const { tx } = useDockerText();

const serverId = computed(() => String(route.params.id ?? ""));
const containerName = computed(() => String(route.params.container ?? ""));
const isServerRoute = computed(() => String(route.params.type ?? "") === "servers");

const server = useServer(serverId.value);
const serverName = computed(() => server.value?.name ?? serverId.value);
const serverTerminalsDisabled = computed(
  () => server.value?.info.container_terminals_disabled ?? false,
);

const containers = useRead(
  "ListContainers",
  () => ({ server: serverId.value }),
  {
    refetchInterval: 10_000,
    enabled: () => !!serverId.value,
  },
);

const container = computed(() =>
  containers.data.value?.find((item) => item.name === containerName.value),
);

const target = computed(() => ({
  type: "Server" as const,
  id: serverId.value,
}));
const permissions = usePermissions(target.value);
const canInspect = computed(() => permissions.value.specificInspect);
const canLogs = computed(() => permissions.value.specificLogs);
const canTerminal = computed(() => permissions.value.specificTerminal);
const canExecute = computed(() => permissions.value.canExecute);

const inspect = useRead(
  "InspectContainer",
  () => ({ server: serverId.value, container: containerName.value }),
  {
    enabled: () => !!serverId.value && canInspect.value,
    refetchInterval: 15_000,
  },
);

useSetTitle(() =>
  [
    serverName.value,
    t("docker.container"),
    containerName.value || tx("unknownName"),
  ]
    .filter(Boolean)
    .join(" | "),
);

const state = computed<Types.ContainerStateStatusEnum>(
  () => container.value?.state ?? Types.ContainerStateStatusEnum.Empty,
);
const intent = computed<ColorIntention>(() =>
  containerStateIntention(state.value, container.value?.health),
);
const tone = computed<StatusTone>(() => {
  switch (intent.value) {
    case "Good":
      return "running";
    case "Warning":
      return "warning";
    case "Critical":
      return "error";
    case "Neutral":
      return "idle";
    default:
      return "unknown";
  }
});
const stateLabel = computed(
  () => fmtContainerState(state.value, container.value?.health) ?? "",
);

/** Container terminals are refused by a Server that disabled them. */
const terminalsDisabled = computed(() => serverTerminalsDisabled.value);

const tabs = computed<TabItem[]>(() => [
  { value: "Info", label: t("resources.tabInfo") },
  {
    value: "Log",
    label: t("resources.tabLogs"),
    disabled:
      !canLogs.value || state.value === Types.ContainerStateStatusEnum.Empty,
  },
  {
    value: "Inspect",
    label: t("resources.tabInspect"),
    disabled: !canInspect.value,
  },
  {
    value: "Terminal",
    label: t("resources.tabTerminal"),
    disabled:
      !canTerminal.value ||
      terminalsDisabled.value ||
      state.value !== Types.ContainerStateStatusEnum.Running,
  },
]);

const tab = ref<string>("Info");

/** Fall back to Info when the remembered tab is no longer allowed. */
watch(
  tabs,
  (list) => {
    const current = list.find((item) => item.value === tab.value);
    if (!current || current.disabled) tab.value = "Info";
  },
  { immediate: true },
);

/**
 * One dialog serves every container execution. Only the actions valid for the
 * current state are offered, so an operator never sees "Pause" on an exited
 * container.
 */
type ActionKey =
  | "StartContainer"
  | "RestartContainer"
  | "PauseContainer"
  | "UnpauseContainer"
  | "StopContainer"
  | "DestroyContainer";

const ACTION_COPY: Record<
  ActionKey,
  { label: DockerActionLabel; danger: boolean; confirmName: boolean }
> = {
  StartContainer: { label: "start", danger: false, confirmName: false },
  RestartContainer: { label: "restart", danger: false, confirmName: false },
  PauseContainer: { label: "pause", danger: false, confirmName: false },
  UnpauseContainer: { label: "unpause", danger: false, confirmName: false },
  StopContainer: { label: "stop", danger: false, confirmName: true },
  DestroyContainer: { label: "destroy", danger: true, confirmName: true },
};

type DockerActionLabel =
  | "start"
  | "stop"
  | "restart"
  | "pause"
  | "unpause"
  | "destroy";

const action = ref<ActionKey | null>(null);
const actionPending = ref(false);

const actionCopy = computed(() =>
  action.value ? ACTION_COPY[action.value] : undefined,
);
const actionLabel = computed(() =>
  actionCopy.value ? tx(actionCopy.value.label) : "",
);
const actionMessage = computed(() => {
  if (!action.value) return "";
  if (action.value === "DestroyContainer") {
    return tx("destroyConfirm", { name: containerName.value });
  }
  return tx("confirmAction", {
    action: actionLabel.value,
    name: containerName.value,
  });
});

const { mutateAsync: destroy } = useExecute("DestroyContainer");
const { mutateAsync: start, isPending: startPending } =
  useExecute("StartContainer");
const { mutateAsync: restart, isPending: restartPending } =
  useExecute("RestartContainer");
const { mutateAsync: stop, isPending: stopPending } =
  useExecute("StopContainer");
const { mutateAsync: pause, isPending: pausePending } =
  useExecute("PauseContainer");
const { mutateAsync: unpause, isPending: unpausePending } =
  useExecute("UnpauseContainer");

const pending = computed(
  () =>
    startPending.value ||
    restartPending.value ||
    stopPending.value ||
    pausePending.value ||
    unpausePending.value ||
    actionPending.value,
);

const serverActionState = useRead(
  "GetServerActionState",
  () => ({ server: serverId.value }),
  { refetchInterval: 5_000, enabled: () => !!serverId.value },
).data;

const actionState = computed(
  () =>
    serverActionState.value as unknown as Record<string, boolean> | undefined,
);

const BUSY_KEYS: Record<ActionKey, string> = {
  StartContainer: "starting_containers",
  RestartContainer: "restarting_containers",
  PauseContainer: "pausing_containers",
  UnpauseContainer: "unpausing_containers",
  StopContainer: "stopping_containers",
  DestroyContainer: "destroying_containers",
};

const actionBusy = computed(
  () => !!(action.value && actionState.value?.[BUSY_KEYS[action.value]]),
);
const actionLoading = computed(() => pending.value || actionBusy.value);

async function runAction() {
  const key = action.value;
  if (!key || !container.value) return;
  actionPending.value = true;
  try {
    const params = {
      server: serverId.value,
      container: containerName.value,
    };
    switch (key) {
      case "StartContainer":
        await start(params);
        break;
      case "RestartContainer":
        await restart(params);
        break;
      case "PauseContainer":
        await pause(params);
        break;
      case "UnpauseContainer":
        await unpause(params);
        break;
      case "StopContainer":
        await stop(params);
        break;
      case "DestroyContainer":
        await destroy(params);
        action.value = null;
        await router.push(`/servers/${encodeURIComponent(serverId.value)}`);
        return;
    }
    action.value = null;
  } finally {
    actionPending.value = false;
  }
}

function begin(key: ActionKey) {
  action.value = key;
}

const canStart = computed(
  () =>
    canExecute.value &&
    !!container.value &&
    state.value === Types.ContainerStateStatusEnum.Exited,
);
const canStop = computed(
  () =>
    canExecute.value &&
    !!container.value &&
    state.value === Types.ContainerStateStatusEnum.Running,
);
const canPause = computed(
  () =>
    canExecute.value &&
    !!container.value &&
    state.value === Types.ContainerStateStatusEnum.Running,
);
const canUnpause = computed(
  () =>
    canExecute.value &&
    !!container.value &&
    state.value === Types.ContainerStateStatusEnum.Paused,
);
const canDestroy = computed(
  () => canExecute.value && !!container.value && isServerRoute.value,
);

/**
 * `CreateDeploymentFromContainer` is the bridge from a hand-started container
 * to a Komodo-managed Deployment: Core reads the live container and copies its
 * name, server and config into the new Deployment.
 */
const deploymentOpen = ref(false);
const deploymentError = ref<string | undefined>(undefined);
const { mutateAsync: createDeployment, isPending: deploymentPending } =
  useWrite("CreateDeploymentFromContainer");

const canCreateDeployment = computed(
  () => canExecute.value && !!container.value && isServerRoute.value,
);

function openDeployment() {
  deploymentError.value = undefined;
  deploymentOpen.value = true;
}

async function submitDeployment() {
  deploymentError.value = undefined;
  try {
    await createDeployment({
      server: serverId.value,
      name: containerName.value,
    });
    deploymentOpen.value = false;
    await router.push("/deployments");
  } catch (e) {
    deploymentError.value =
      e instanceof Error ? e.message : t("common.unexpectedError");
  }
}

const labels = computed<Array<[string, string]>>(() => {
  const source = inspect.data.value?.Config?.Labels ?? container.value?.labels;
  if (!source) return [];
  return Object.entries(source);
});

const detailRows = computed<Record<string, unknown>[]>(() => {
  const current = container.value;
  if (!current) return [];
  return [
    {
      id: current.id ?? "—",
      image: current.image ?? "—",
      network_mode: current.network_mode ?? "—",
      networks: current.networks?.join(", ") || "—",
    },
  ];
});

const detailColumns = computed<DataTableColumn[]>(() => [
  { key: "id", label: tx("id") },
  { key: "image", label: t("docker.image") },
  { key: "network_mode", label: t("docker.networkMode") },
  { key: "networks", label: t("docker.networks") },
]);

const infoCards = computed(() => {
  const current = container.value;
  const items: Array<{ label: string; value?: string; mono?: boolean }> = [];
  if (current?.status) {
    items.push({ label: t("docker.status"), value: current.status });
  }
  if (current?.id) {
    items.push({ label: tx("id"), value: current.id, mono: true });
  }
  if (current?.compose_project) {
    items.push({ label: "Compose", value: current.compose_project });
  }
  return items;
});

const loadError = computed(() =>
  containers.error.value
    ? tx("loadFailed")
    : !container.value && !containers.isPending.value
      ? tx("notFoundContainer", { name: containerName.value })
      : undefined,
);

const crumbs = computed(() => [
  { label: t("nav.servers"), to: "/servers" },
  {
    label: serverName.value,
    to: `/servers/${encodeURIComponent(serverId.value)}`,
  },
  { label: containerName.value || t("docker.container") },
]);

// ============== LOG TAB ==============
//
// Two Core reads back the tab, mirroring `komodo-main/ui`: `GetContainerLog`
// tails the container log split into stdout/stderr, and `SearchContainerLog`
// greps the same tail once the operator adds search terms (`tail` is not a
// parameter of the search call, and all of its matches land on stdout).

const LOG_TAILS = [100, 500, 1000, 5000] as const;

const logStream = ref<"stdout" | "stderr">("stdout");
const logTail = ref<number>(100);
const logTimestamps = ref(false);
const logPoll = ref(false);
const logInverted = ref(false);
const logTerms = ref<string[]>([]);
const logDraft = ref<string>("");

const logEnabled = computed(
  () => !!serverId.value && !!containerName.value && canLogs.value,
);
const logSearching = computed(() => logTerms.value.length > 0);
const logRefetch = () => (logPoll.value ? 10_000 : undefined);

/** Tail of the container log, split by stdout/stderr by Core. */
const tailLog = useRead(
  "GetContainerLog",
  () => ({
    server: serverId.value,
    container: containerName.value,
    tail: logTail.value,
    timestamps: logTimestamps.value,
  }),
  {
    enabled: () => logEnabled.value && !logSearching.value,
    refetchInterval: logRefetch,
  },
);

/** The same tail, filtered by `grep` on Core's host. */
const searchLog = useRead(
  "SearchContainerLog",
  () => ({
    server: serverId.value,
    container: containerName.value,
    terms: logTerms.value,
    combinator: Types.SearchCombinator.And,
    invert: logInverted.value,
    timestamps: logTimestamps.value,
  }),
  {
    enabled: () => logEnabled.value && logSearching.value,
    refetchInterval: logRefetch,
  },
);

const activeLog = computed<Types.Log | undefined>(() =>
  logSearching.value ? searchLog.data.value : tailLog.data.value,
);
const logPending = computed(() =>
  logSearching.value ? searchLog.isPending.value : tailLog.isPending.value,
);
const logError = computed(() =>
  logSearching.value ? searchLog.error.value : tailLog.error.value,
);

/** Search answers on stdout only; a tail may carry both streams. */
const shownStream = computed<"stdout" | "stderr">(() => {
  if (logSearching.value) return "stdout";
  const data = tailLog.data.value;
  if (logStream.value === "stdout" && !data?.stdout && data?.stderr) {
    return "stderr";
  }
  if (logStream.value === "stderr" && !data?.stderr && data?.stdout) {
    return "stdout";
  }
  return logStream.value;
});

const logText = computed(() => activeLog.value?.[shownStream.value] ?? "");
const logUnavailable = computed(
  () => !logEnabled.value || logError.value !== undefined,
);
const logErrorText = computed(() =>
  logError.value
    ? logError.value instanceof Error
      ? logError.value.message
      : t("common.unexpectedError")
    : undefined,
);

/** The stream switch only makes sense for a tail that carries both. */
const streamLocked = computed(
  () => logSearching.value || !tailLog.data.value?.stderr,
);
const streamOptions = computed(() => [
  { value: "stdout" as const, label: t("logs.stdout") },
  { value: "stderr" as const, label: t("logs.stderr") },
]);
const tailOptions = computed(() =>
  LOG_TAILS.map((value) => ({ value, label: t("logs.lines", { count: value }) })),
);

function addLogTerm() {
  const term = logDraft.value.trim();
  if (!term) return;
  if (logTerms.value.includes(term)) {
    toast(t("logs.termDuplicate"), "info");
    logDraft.value = "";
    return;
  }
  logTerms.value = [...logTerms.value, term];
  logDraft.value = "";
}

function removeLogTerm(term: string) {
  logTerms.value = logTerms.value.filter((item) => item !== term);
}

function clearLogSearch() {
  logTerms.value = [];
  logDraft.value = "";
}

/** A different container never inherits the previous one's search terms. */
watch(containerName, () => clearLogSearch());

/** `TerminalTarget` is `{ type: "Container", params: { server, container } }`. */
const terminalTarget = computed<Types.TerminalTarget>(() => ({
  type: "Container",
  params: {
    server: serverId.value,
    container: containerName.value,
  },
}));
</script>

<template>
  <PageFrame>
    <template #breadcrumbs>
      <Breadcrumbs :crumbs="crumbs" />
    </template>

    <PageGuard :is-pending="containers.isPending.value" :error="loadError">
      <header class="container-hero">
        <div class="container-hero__title">
          <h1>{{ containerName }}</h1>
          <StatusBadge :label="stateLabel" :tone="tone" />
          <span v-if="container?.status" class="container-hero__status">
            {{ container.status }}
          </span>
        </div>

        <div class="container-hero__meta">
          <span class="container-hero__type">{{ t("docker.container") }}</span>
          <DockerLink
            v-if="container?.image"
            type="Image"
            :server-id="serverId"
            :name="container.image"
            :id="container.image_id"
          />
          <DockerLink
            v-for="network in container?.networks ?? []"
            :key="network"
            type="Network"
            :server-id="serverId"
            :name="network"
          />
          <DockerLink
            v-for="volume in container?.volumes ?? []"
            :key="volume"
            type="Volume"
            :server-id="serverId"
            :name="volume"
          />
        </div>

        <div v-if="container?.ports?.length" class="container-hero__ports">
          <ContainerPorts :ports="container.ports" :server-id="serverId" />
        </div>

        <div v-if="infoCards.length" class="container-hero__cards">
          <InfoCard
            v-for="item in infoCards"
            :key="item.label"
            :label="item.label"
            :value="item.value"
            :mono="item.mono"
          />
        </div>
      </header>

      <section v-if="canExecute" class="container-exec">
        <h2>{{ tx("execute") }}</h2>
        <div class="container-exec__actions">
          <Button
            v-if="canStart"
            variant="primary"
            :disabled="pending"
            @click="begin('StartContainer')"
          >
            <template #icon-left>
              <Play :size="14" />
            </template>
            {{ tx("start") }}
          </Button>

          <Button
            v-if="canStop || canPause"
            :disabled="pending"
            @click="begin('RestartContainer')"
          >
            <template #icon-left>
              <RefreshCcw :size="14" />
            </template>
            {{ tx("restart") }}
          </Button>

          <Button
            v-if="canPause"
            :disabled="pending"
            @click="begin('PauseContainer')"
          >
            <template #icon-left>
              <Pause :size="14" />
            </template>
            {{ tx("pause") }}
          </Button>

          <Button
            v-if="canUnpause"
            :disabled="pending"
            @click="begin('UnpauseContainer')"
          >
            <template #icon-left>
              <Play :size="14" />
            </template>
            {{ tx("unpause") }}
          </Button>

          <Button
            v-if="canStop"
            :disabled="pending"
            @click="begin('StopContainer')"
          >
            <template #icon-left>
              <Square :size="14" />
            </template>
            {{ tx("stop") }}
          </Button>

          <Button
            v-if="canCreateDeployment"
            variant="primary"
            :disabled="pending || deploymentPending"
            @click="openDeployment"
          >
            <template #icon-left>
              <Layers :size="14" />
            </template>
            {{ tx("createDeployment") }}
          </Button>

          <Button
            v-if="canDestroy"
            variant="danger"
            :disabled="pending"
            @click="begin('DestroyContainer')"
          >
            <template #icon-left>
              <Trash2 :size="14" />
            </template>
            {{ tx("destroy") }}
          </Button>
        </div>
      </section>

      <Tabs v-model:value="tab" :tabs="tabs">
        <template #panel-Info>
          <div class="container-panel">
            <SectionCard :title="tx('details')">
              <template #icon>
                <Info :size="16" />
              </template>
              <DataTable
                :columns="detailColumns"
                :rows="detailRows"
                :row-key="(row: Record<string, unknown>) => String(row.id)"
                :empty-title="tx('noData')"
              />
            </SectionCard>

            <SectionCard v-if="labels.length" :title="tx('labels')">
              <LabelsSection :options="labels" searchable />
            </SectionCard>
          </div>
        </template>

        <template #panel-Log>
          <div class="container-panel">
            <SectionCard :title="t('logs.title')">
              <template #actions>
                <div v-if="canLogs" class="log-controls">
                  <input
                    v-model="logDraft"
                    class="ak-input is-sm log-search"
                    type="text"
                    :placeholder="t('logs.search')"
                    :aria-label="t('logs.search')"
                    autocomplete="off"
                    spellcheck="false"
                    @keydown.enter.prevent="addLogTerm"
                  />

                  <Button size="sm" @click="addLogTerm">
                    {{ t("logs.addTerm") }}
                  </Button>

                  <Button
                    v-for="term in logTerms"
                    :key="term"
                    size="sm"
                    variant="danger"
                    :title="t('logs.removeTerm')"
                    @click="removeLogTerm(term)"
                  >
                    {{ term }} ×
                  </Button>

                  <Button
                    v-if="logTerms.length"
                    size="sm"
                    variant="ghost"
                    @click="clearLogSearch"
                  >
                    {{ t("common.clear") }}
                  </Button>

                  <Segmented
                    v-model="logStream"
                    :options="streamOptions"
                    :disabled="streamLocked"
                    :aria-label="t('logs.stream')"
                    size="sm"
                  />

                  <Switch
                    v-if="logSearching"
                    v-model="logInverted"
                    :label="t('logs.invert')"
                  />
                  <Switch v-model="logTimestamps" :label="t('logs.timestamps')" />
                  <Switch v-model="logPoll" :label="t('logs.poll')" />

                  <select
                    v-if="!logSearching"
                    v-model.number="logTail"
                    class="ak-select is-sm log-tail"
                    :aria-label="t('logs.tail')"
                  >
                    <option
                      v-for="option in tailOptions"
                      :key="option.value"
                      :value="option.value"
                    >
                      {{ option.label }}
                    </option>
                  </select>
                </div>
              </template>

              <p v-if="logUnavailable" class="ak-small ak-muted">
                {{ logErrorText ?? t("logs.unavailable") }}
              </p>
              <p v-else-if="logPending" class="ak-small ak-muted">
                {{ t("common.loading") }}
              </p>
              <p v-else-if="!logText" class="ak-small ak-muted">
                {{ t("logs.none") }}
              </p>
              <LogViewer v-else :log="logText" />
            </SectionCard>
          </div>
        </template>

        <template #panel-Inspect>
          <div class="container-panel">
            <InspectSection :json="inspect.data.value" :title="tx('showJson')" />
          </div>
        </template>

        <template #panel-Terminal>
          <div class="container-panel">
            <SectionCard :title="t('docker.terminal')">
              <template #icon>
                <TerminalIcon :size="16" />
              </template>
              <TerminalSection :target="terminalTarget" />
            </SectionCard>
          </div>
        </template>
      </Tabs>

      <ConfirmModal
        :open="action !== null"
        :title="actionLabel"
        :message="actionMessage"
        :confirm-label="actionLabel"
        :danger="actionCopy?.danger ?? false"
        :loading="actionLoading"
        :confirm-name="actionCopy?.confirmName ? containerName : undefined"
        @update:open="(open: boolean) => !open && (action = null)"
        @confirm="runAction"
      />

      <Modal
        v-model:open="deploymentOpen"
        :title="tx('createDeployment')"
        narrow
      >
        <p class="ak-small ak-muted">{{ tx("createDeploymentHint") }}</p>
        <div class="ak-field">
          <label>{{ t("common.name") }}</label>
          <input
            class="ak-input ak-mono"
            type="text"
            :value="containerName"
            readonly
            autocomplete="off"
            spellcheck="false"
          />
        </div>
        <p v-if="deploymentError" class="ak-small danger-text">
          {{ deploymentError }}
        </p>

        <template #footer>
          <button class="ak-btn" type="button" @click="deploymentOpen = false">
            {{ t("common.cancel") }}
          </button>
          <button
            class="ak-btn is-primary"
            type="button"
            :disabled="deploymentPending"
            @click="submitDeployment"
          >
            <svg
              v-if="deploymentPending"
              class="ak-icon ak-spin"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
              stroke-linecap="round"
              aria-hidden="true"
            >
              <path d="M21 12a9 9 0 1 1-6.2-8.56" />
            </svg>
            {{ tx("createDeploymentSubmit") }}
          </button>
        </template>
      </Modal>
    </PageGuard>
  </PageFrame>
</template>

<style scoped>
.container-hero {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--border);
}

.container-hero__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.container-hero__title h1 {
  margin: 0;
  font-size: 1.3rem;
  font-weight: 650;
  color: var(--text);
  overflow-wrap: anywhere;
}

.container-hero__status {
  font-size: 0.86rem;
  color: var(--muted);
}

.container-hero__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.container-hero__type {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--accent-text);
  background: var(--accent-weak);
  padding: 2px 8px;
  border-radius: 999px;
}

.container-hero__ports {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.container-hero__cards {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.container-exec {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.container-exec h2 {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 650;
  color: var(--text);
}

.container-exec__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.container-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.danger-text {
  color: var(--danger);
}

.log-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.log-search {
  width: 180px;
}

.log-tail {
  width: 130px;
}
</style>
