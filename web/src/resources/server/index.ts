/**
 * The Server resource's half of `ResourceComponents`.
 *
 * `web/src/resources/index.ts` maps `"Server"` onto `ServerComponents`; the
 * generic `ResourceTable`, `ResourceHeader` and `ResourcePage` render
 * whatever this object exposes. A `.ts` module (no `.vue` in a type-only
 * import graph), so importing the facade never drags a component into a
 * type-only edge.
 *
 * The bundle is built with `satisfies ServerComponents` against the local
 * `bundle-types.ts` contract — the same approach the Build slice takes — so
 * this folder type-checks on its own while the shared contract lands.
 */
import type { Component } from "vue";
import type { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { useListItem, useRead } from "@/lib/hooks";
import type { RequiredResourceComponents } from "./bundle-types";
import ServerTable from "./table/ServerTable.vue";
import ServerHeader from "./ServerHeader.vue";
import ServerStateBadge from "./ServerStateBadge.vue";
import ServerVersion from "./ServerVersion.vue";
import ServerTabs from "./tabs/ServerTabs.vue";
import ServerInfoCpu from "./info/ServerInfoCpu.vue";
import ServerInfoLoad from "./info/ServerInfoLoad.vue";
import ServerInfoMemory from "./info/ServerInfoMemory.vue";
import ServerInfoDisk from "./info/ServerInfoDisk.vue";
import ServerInfoPublicIp from "./info/ServerInfoPublicIp.vue";
import ServerInfoErr from "./info/ServerInfoErr.vue";
import ConfirmServerPubkey from "./ConfirmServerPubkey.vue";
import ServerIcon from "./ServerIcon.vue";
import ServerNew from "./ServerNew.vue";
import ServerBatchExecutions from "./ServerBatchExecutions.vue";
import {
  StartAllContainers,
  RestartAllContainers,
  PauseAllContainers,
  UnpauseAllContainers,
  StopAllContainers,
  PruneBuildx,
  PruneSystem,
} from "./executions";

export { default as ServerTabs } from "./tabs/ServerTabs.vue";
export { default as ServerConfig } from "./tabs/ServerConfig.vue";
export { default as ServerStats } from "./tabs/ServerStats.vue";
export { default as ServerDocker } from "./tabs/ServerDocker.vue";
export { default as ServerResources } from "./tabs/ServerResources.vue";
export { default as ServerTerminals } from "./tabs/ServerTerminals.vue";
export { default as ServerAlerts } from "./tabs/ServerAlerts.vue";
export { default as ServerUpdates } from "./tabs/ServerUpdates.vue";
export { default as ServerCurrentStats } from "./tabs/ServerCurrentStats.vue";
export { default as ServerHistoricalStats } from "./tabs/ServerHistoricalStats.vue";
export { default as ServerDisks } from "./tabs/ServerDisks.vue";
export { default as ServerProcesses } from "./tabs/ServerProcesses.vue";
export { default as ServerContainerStats } from "./tabs/ServerContainerStats.vue";
export { default as ServerNew } from "./ServerNew.vue";
export { default as ServerHeader } from "./ServerHeader.vue";
export { default as ServerIcon } from "./ServerIcon.vue";
export { default as ServerStateBadge } from "./ServerStateBadge.vue";
export { default as ServerVersion } from "./ServerVersion.vue";
export { default as ConfirmServerPubkey } from "./ConfirmServerPubkey.vue";
export { default as ServerBatchExecutions } from "./ServerBatchExecutions.vue";

export { default as ServerInfoCpu } from "./info/ServerInfoCpu.vue";
export { default as ServerInfoLoad } from "./info/ServerInfoLoad.vue";
export { default as ServerInfoMemory } from "./info/ServerInfoMemory.vue";
export { default as ServerInfoDisk } from "./info/ServerInfoDisk.vue";
export { default as ServerInfoPublicIp } from "./info/ServerInfoPublicIp.vue";
export { default as ServerInfoErr } from "./info/ServerInfoErr.vue";

export * from "./hooks";
export * from "./executions";

/**
 * The one-line pitch above the Servers list.
 *
 * A render function rather than a `.vue` file: the registry renders
 * `Description` inside whatever markup its list page uses, and this is a
 * single sentence.
 */
const ServerDescriptionComponent = {
  setup() {
    const { t } = useI18n();
    return () => t("resources.server.description");
  },
} as unknown as Component;

/** Every Server (`ListServers`, for selectors and omni search). */
export function useServers() {
  return useRead("ListServers", {}, { refetchInterval: 30_000 }).data;
}

export const ServerComponents = {
  useListItem: (id: string | undefined, useName?: boolean) =>
    useListItem("Server", id, useName),
  useFull: (id: string) =>
    useRead("GetServer", () => ({ server: id }), { refetchInterval: 30_000 })
      .data.value,
  useResourceLinks: (resource: { config?: { links?: string[] } } | undefined) =>
    (resource as Types.Server | undefined)?.config?.links,
  Description: ServerDescriptionComponent,
  New: ServerNew,
  Table: ServerTable,
  BatchExecutions: ServerBatchExecutions,
  Icon: ServerIcon,
  State: ServerStateBadge,
  ResourcePageHeader: ServerHeader,
  Config: ServerTabs,

  /** Own Config/Alerts/Updates tabs; ResourcePage skips its outer body tabs. */
  ownsBodyTabs: true,

  Info: {
    ServerVersion,
    PublicIp: ServerInfoPublicIp,
    Cpu: ServerInfoCpu,
    LoadAvg: ServerInfoLoad,
    Memory: ServerInfoMemory,
    Disk: ServerInfoDisk,
    Err: ServerInfoErr,
    ConfirmServerPubkey,
  },
  Executions: {
    StartAll: StartAllContainers,
    RestartAll: RestartAllContainers,
    PauseAll: PauseAllContainers,
    UnpauseAll: UnpauseAllContainers,
    StopAll: StopAllContainers,
    PruneBuildx,
    PruneSystem,
  },
} satisfies RequiredResourceComponents<
  Types.ServerConfig,
  Types.ServerInfo,
  Types.ServerListItemInfo
>;

export default ServerComponents;
