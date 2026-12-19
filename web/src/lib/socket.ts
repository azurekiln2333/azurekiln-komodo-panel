/**
 * The reactive WebSocket manager: connects to `/ws/update` while the
 * token is good and the user enabled, turns every `UpdateListItem` into
 * refetches (ported from `komodo-main/ui/src/lib/socket.tsx`), coalesces
 * message bursts (`socket-batching.ts`), and watches for gaps (tab
 * hidden, network loss, machine sleep) that mean messages were missed.
 */

import { Types } from "@/api/komodo-client";
import { computed, getCurrentScope, onScopeDispose, ref, watch } from "vue";
import {
  invalidateQueries,
  refetchQueries,
  type QueryKey,
} from "./query.ts";
import {
  coalescedInvalidator,
  updateListItemChanged,
} from "./socket-batching.ts";
import {
  changesServerResourceCounts,
  SERVER_RESOURCE_COUNTS_KEY,
} from "./server-resource-counts.ts";
import { komodoClient, useIsAuthenticated, useRead, useUser } from "./hooks.ts";
import { toast } from "./toast.ts";

/**
 * A gap longer than Core's keep-alive interval (`WS_KEEP_ALIVE_INTERVAL`,
 * 30s) means the socket could have died without us seeing the close, so
 * anything it would have delivered has to be assumed missed.
 */
const STALE_AFTER_MS = 30_000;

/** How often to check for a wall clock jump (ie. the machine was suspended). */
const SLEEP_WATCHDOG_INTERVAL_MS = 10_000;

/** The socket state of this tab. */
const ws = ref<WebSocket | undefined>(undefined);
const connected = ref(false);
/** How many sockets this page load has opened (0: the first). */
const count = ref(0);

/** Whether the `/ws/update` socket is logged in. */
export function useWebsocketConnected() {
  return computed(() => connected.value);
}

/** Closes the socket and asks for a fresh one. */
export function useWebsocketReconnect() {
  return () => {
    // Close any socket which is not already closing / closed, including
    // one still CONNECTING, so it cannot leak a second logged in socket
    // which duplicates every update.
    const socket = ws.value;
    if (socket && socket.readyState < WebSocket.CLOSING) {
      socket.close();
    }
    ws.value = undefined;
    connected.value = false;
    count.value += 1;
  };
}

// ============== INVALIDATION MAP ==============

/**
 * The Swarm reads a Stack / Deployment Update changes, when it targets a
 * Swarm: a deploy replaces services and their tasks.
 */
const SWARM_WORKLOAD_READS: QueryKey[] = [
  ["ListSwarmStacks"],
  ["InspectSwarmStack"],
  ["ListSwarmServices"],
  ["InspectSwarmService"],
  ["ListSwarmTasks"],
  ["InspectSwarmTask"],
];

/** Prevents multiple redundant in progress notifications. */
const IN_PROGRESS_UPDATES = new Set<string>();

/** What the lists last showed of the Updates in progress. */
const LISTED_UPDATES = new Map<string, string>();

function notifyUpdate(update: Types.UpdateListItem) {
  const state =
    update.status !== Types.UpdateStatus.Complete
      ? "In Progress"
      : update.success
        ? "Complete"
        : "Failed";
  const kind =
    state === "In Progress" ? "info" : state === "Complete" ? "success" : "error";
  const target =
    update.target?.type === "System"
      ? "System"
      : `${update.target?.type} ${update.target?.id}`;
  toast(`${update.operation} — ${state} (${target})`, kind);
}

/** Turns one Update message into the refetches it means. */
export function onUpdate(
  update: Types.UpdateListItem,
  invalidate: (...keys: QueryKey[]) => void = (...keys) =>
    invalidateQueries(...keys),
) {
  if (!update?.target) return;
  const state =
    update.status !== Types.UpdateStatus.Complete
      ? "In Progress"
      : update.success
        ? "Complete"
        : "Failed";

  if (update.no_op) {
    // The run found nothing to do (eg. a Deploy If Changed which detected
    // no changes): nothing happened to tell about.
    IN_PROGRESS_UPDATES.delete(update.id);
  } else if (state === "In Progress") {
    if (!IN_PROGRESS_UPDATES.has(update.id)) {
      IN_PROGRESS_UPDATES.add(update.id);
      notifyUpdate(update);
    }
  } else {
    IN_PROGRESS_UPDATES.delete(update.id);
    notifyUpdate(update);
  }

  // The open Update (its logs) and the resource's busy state.
  invalidate(["GetUpdate", { id: update.id }]);
  const targetId = update.target.id;
  switch (update.target.type) {
    case "Swarm":
      invalidate(["GetSwarmActionState", { swarm: targetId }]);
      break;
    case "Server":
      invalidate(["GetServerActionState", { server: targetId }]);
      break;
    case "Stack":
      invalidate(["GetStackActionState", { stack: targetId }]);
      break;
    case "Deployment":
      invalidate(["GetDeploymentActionState", { deployment: targetId }]);
      break;
    case "Build":
      invalidate(["GetBuildActionState", { build: targetId }]);
      break;
    case "Repo":
      invalidate(["GetRepoActionState", { repo: targetId }]);
      break;
    case "Procedure":
      invalidate(["GetProcedureActionState", { procedure: targetId }]);
      break;
    case "Action":
      invalidate(["GetActionActionState", { action: targetId }]);
      break;
    case "ResourceSync":
      invalidate(["GetResourceSyncActionState", { sync: targetId }]);
      break;
    default:
      break;
  }

  // The lists show an Update's status and its resource's state, which
  // change when it starts, fails or completes, not with each log line.
  if (updateListItemChanged(LISTED_UPDATES, update)) {
    invalidate(["ListUpdates"], ["ListActiveResources"]);
    if (update.operation === Types.Operation.RunBuild) {
      invalidate(["ListBuilds"]);
    } else if (
      [
        Types.Operation.CloneRepo,
        Types.Operation.PullRepo,
        Types.Operation.BuildRepo,
      ].includes(update.operation)
    ) {
      invalidate(["ListRepos"]);
    } else if (update.operation === Types.Operation.RunProcedure) {
      invalidate(["ListProcedures"]);
    } else if (update.operation === Types.Operation.RunAction) {
      invalidate(["ListActions"]);
    } else if (update.operation === Types.Operation.Deploy) {
      invalidate(["ListDeployments"]);
    } else if (update.operation === Types.Operation.DeployStack) {
      invalidate(["ListStacks"]);
    }
  }

  if (update.status !== Types.UpdateStatus.Complete) return;

  invalidate(["ListAlerts"]);

  if (changesServerResourceCounts(update.operation)) {
    invalidate(SERVER_RESOURCE_COUNTS_KEY);
  }

  // Docker infos (a no-op changed nothing on the host).
  if (
    !update.no_op &&
    ["Server", "Deployment", "Stack"].includes(update.target.type)
  ) {
    invalidate(
      ["ListContainers"],
      ["ListAllContainers"],
      ["InspectContainer"],
      ["ListNetworks"],
      ["InspectNetwork"],
      ["ListImages"],
      ["InspectImage"],
      ["ListVolumes"],
      ["InspectVolume"],
      ["GetResourceMatchingContainer"],
    );
  }

  switch (update.target.type) {
    case "Swarm":
      invalidate(
        ["ListSwarms"],
        ["ListFullSwarms"],
        ["GetSwarmsSummary"],
        ["GetSwarm"],
        ["ListSwarmNodes"],
        ["InspectSwarmNode"],
        ["ListSwarmStacks"],
        ["InspectSwarmStack"],
        ["ListSwarmServices"],
        ["InspectSwarmService"],
        ["ListSwarmTasks"],
        ["InspectSwarmTask"],
        ["ListSwarmConfigs"],
        ["InspectSwarmConfig"],
        ["ListSwarmSecrets"],
        ["InspectSwarmSecret"],
      );
      break;
    case "Server":
      invalidate(
        ["ListServers"],
        ["ListFullServers"],
        ["GetServersSummary"],
        ["GetServer"],
        ["GetServerState"],
        ["GetHistoricalServerStats"],
      );
      break;
    case "Stack":
      invalidate(
        ["ListStacks"],
        ["ListFullStacks"],
        ["GetStacksSummary"],
        ["ListCommonStackExtraArgs"],
        ["ListComposeProjects"],
        ["ListContainers"],
        ["ListNetworks"],
        ["ListImages"],
        ["GetStackLog", { stack: targetId }],
        ["SearchStackLog", { stack: targetId }],
        ["GetStack"],
        ["ListStackServices"],
        ["GetResourceMatchingContainer"],
        ["InspectStackSwarmService"],
        ["InspectStackSwarmInfo"],
        ...SWARM_WORKLOAD_READS,
      );
      break;
    case "Deployment":
      invalidate(
        ["ListDeployments"],
        ["ListFullDeployments"],
        ["GetDeploymentsSummary"],
        ["ListContainers"],
        ["ListNetworks"],
        ["ListImages"],
        ["GetDeployment"],
        ["GetDeploymentLog", { deployment: targetId }],
        ["SearchDeploymentLog", { deployment: targetId }],
        ["GetDeploymentContainer"],
        ["GetResourceMatchingContainer"],
        ["InspectDeploymentSwarmService"],
        ...SWARM_WORKLOAD_READS,
      );
      break;
    case "Build":
      invalidate(
        ["ListBuilds"],
        ["ListFullBuilds"],
        ["GetBuildsSummary"],
        ["GetBuildMonthlyStats"],
        ["GetBuild"],
        ["ListBuildVersions"],
      );
      break;
    case "Repo":
      invalidate(
        ["ListRepos"],
        ["ListFullRepos"],
        ["GetReposSummary"],
        ["GetRepo"],
      );
      break;
    case "Procedure":
      invalidate(
        ["ListSchedules"],
        ["ListProcedures"],
        ["ListFullProcedures"],
        ["GetProceduresSummary"],
        ["GetProcedure"],
      );
      break;
    case "Action":
      invalidate(
        ["ListSchedules"],
        ["ListActions"],
        ["ListFullActions"],
        ["GetActionsSummary"],
        ["GetAction"],
      );
      break;
    case "ResourceSync":
      invalidate(
        ["ListResourceSyncs"],
        ["ListFullResourceSyncs"],
        ["GetResourceSyncsSummary"],
        ["GetResourceSync"],
      );
      break;
    case "Builder":
      invalidate(
        ["ListBuilders"],
        ["ListFullBuilders"],
        ["GetBuildersSummary"],
        ["GetBuilder"],
      );
      break;
    case "Alerter":
      invalidate(
        ["ListAlerters"],
        ["ListFullAlerters"],
        ["GetAlertersSummary"],
        ["GetAlerter"],
      );
      break;
    case "System":
      if (update.operation.includes("Variable")) {
        invalidate(["ListVariables"], ["GetVariable"]);
      }
      break;
    default:
      break;
  }
}

// ============== SOCKET MANAGER ==============

let started = false;
let reconnectTimeout: ReturnType<typeof setTimeout> | undefined;
let watchdogInterval: ReturnType<typeof setInterval> | undefined;
let lastResume = 0;
let hiddenAt: number | undefined;

function closeSocket() {
  const socket = ws.value;
  if (socket && socket.readyState < WebSocket.CLOSING) socket.close();
  ws.value = undefined;
  connected.value = false;
}

/** Resyncs every query on screen after a gap the socket didn't cover. */
function resyncAll() {
  refetchQueries();
}

/**
 * After a pause long enough to hide a dead socket, rebuild it if it
 * can't be trusted, else refetch what is on screen.
 *
 * `force` is for the pauses which actually produce half open sockets
 * (suspend, network loss). A backgrounded tab should keep its socket, so
 * there `readyState` is enough to go on.
 */
function onResume(pausedFor: number, force: boolean, reconnect: () => void) {
  if (pausedFor < STALE_AFTER_MS) return;
  // One resume can trip several triggers (waking a suspended machine
  // fires `online` and jumps the wall clock).
  const now = Date.now();
  if (now - lastResume < SLEEP_WATCHDOG_INTERVAL_MS) return;
  lastResume = now;
  console.info("Resuming after", Math.round(pausedFor / 1000), "s pause");
  const socket = ws.value;
  const untrusted = force || !socket || socket.readyState !== WebSocket.OPEN;
  if (untrusted) {
    // Rebuilding the socket resyncs on login.
    reconnect();
  } else {
    resyncAll();
  }
}

/**
 * Starts the `/ws/update` socket manager. Call once at the app root
 * (`App.vue`). Returns `{ connected, reconnect, startSocketManager }`.
 */
export function useWebsocket() {
  // Only connect while the token is good and the user enabled: Core
  // refuses the socket's login otherwise, and each refusal (one per
  // reconnect, every 5s) counts against its per IP auth rate limit,
  // which logging in shares.
  const authenticated = useIsAuthenticated();
  const { data: cachedUser, failureCount } = useUser();
  const user = computed(() =>
    authenticated.value && cachedUser.value?.enabled
      ? cachedUser.value
      : undefined,
  );
  // While `GetUser` is retrying (Core not answering), no new socket is
  // opened: its login would fail and count against the auth rate limit
  // too. The socket in place is kept.
  const userFailing = computed(() => failureCount.value > 0);
  const disableReconnect = useRead(
    "GetCoreInfo",
    {},
    { enabled: () => !!user.value },
  ).data;
  const reconnect = useWebsocketReconnect();
  // The coalesced invalidator: a burst of messages refetches each query
  // once right away and once at its end, instead of once per message.
  const invalidate = coalescedInvalidator({ invalidateQueries });

  const connect = () => {
    if (ws.value) return;
    const socketCount = count.value;
    let closed = false;
    const socket = komodoClient().get_update_websocket({
      on_login: () => {
        console.info(socketCount, "| Logged into Update websocket");
        connected.value = true;
        if (socketCount > 0) {
          // Not the first socket of this page load, so there was a window
          // with no socket - and a gap. Resync everything on screen.
          console.info(socketCount, "| Resyncing queries after reconnect");
          resyncAll();
        }
      },
      on_update: (update: Types.UpdateListItem) => {
        onUpdate(update, invalidate);
      },
      on_invalid_user: (msg: unknown) => {
        console.warn(socketCount, "| Update websocket user invalid", msg);
        refetchQueries(["GetUser"], { cancelRefetch: false });
      },
      on_close: () => {
        if (closed) return;
        closed = true;
        console.info(socketCount, "| Update websocket connection closed");
        connected.value = false;
        if (ws.value === socket) ws.value = undefined;
        if (disableReconnect.value?.disable_websocket_reconnect) return;
        if (reconnectTimeout !== undefined) clearTimeout(reconnectTimeout);
        reconnectTimeout = setTimeout(() => {
          if (count.value === socketCount) {
            console.info(socketCount, "| Automatically triggering reconnect");
            reconnect();
          }
        }, 5_000);
      },
    });
    ws.value = socket as unknown as WebSocket;
  };

  watch(
    [user, userFailing, () => disableReconnect.value],
    ([currentUser, failing, info]) => {
      // Logged out: tear down the socket so a logged out tab does not
      // keep receiving the previous user's updates.
      if (!currentUser) {
        closeSocket();
        return;
      }
      if (!failing && info && !info.disable_websocket_reconnect) {
        if (!ws.value || ws.value.readyState === WebSocket.CLOSED) {
          connect();
        }
      }
    },
    { immediate: true },
  );

  const startSocketManager = () => {
    if (started) return;
    started = true;
    if (typeof document === "undefined") return;

    // Tab visibility. A tab opened in the background seeds `hiddenAt` at
    // mount so the first foreground measures real elapsed time.
    if (document.visibilityState === "hidden") hiddenAt = Date.now();
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt = Date.now();
        return;
      }
      const wasHiddenAt = hiddenAt;
      hiddenAt = undefined;
      onResume(
        wasHiddenAt ? Date.now() - wasHiddenAt : Infinity,
        false,
        reconnect,
      );
    };
    // Regaining the network drops updates for however long it was gone,
    // and leaves the old socket half open.
    const onOnline = () => onResume(Infinity, true, reconnect);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("online", onOnline);

    // Wall clock watchdog: timers do not run while the machine is
    // suspended, so a tick arriving far later than scheduled means the
    // page was asleep.
    let last = Date.now();
    watchdogInterval = setInterval(() => {
      const now = Date.now();
      const drift = now - last;
      last = now;
      if (document.visibilityState !== "visible") return;
      onResume(drift, true, reconnect);
    }, SLEEP_WATCHDOG_INTERVAL_MS);

    if (getCurrentScope()) {
      onScopeDispose(() => {
        document.removeEventListener("visibilitychange", onVisibilityChange);
        window.removeEventListener("online", onOnline);
        if (watchdogInterval !== undefined) {
          clearInterval(watchdogInterval);
          watchdogInterval = undefined;
        }
      });
    }
  };

  return {
    connected: computed(() => connected.value),
    reconnect,
    startSocketManager,
  };
}
