/**
 * Server-slice translation with a fallback table.
 *
 * `web/src/i18n/locales/*` is owned by the i18n slice, and this build's
 * dictionaries ship without many of the `docker.*` keys the Server
 * components use (system info, cores, server state, …). A missing key renders
 * as itself, so the badge would read `docker.coreCountValue` instead of a
 * number.
 *
 * `tr()` keeps `useI18n().t` as the translator — every locale still resolves
 * through it — and only supplies English text for the keys no dictionary
 * defines yet. Once the i18n slice adds them, these entries are dead weight
 * and can be deleted.
 */
import { hasTranslation, t, type TranslationParams } from "@/i18n";

/**
 * English source text for Server-slice keys the dictionaries do not define.
 * Names are the keys the components already pass to `t`, so removing this
 * table later is mechanical.
 */
export const SERVER_LABEL_FALLBACK: Record<string, string> = {
  "common.unknown": "Unknown",

  // Server state and version
  "docker.stateOk": "OK",
  "docker.stateNotOk": "Not OK",
  "docker.stateVersionMismatch": "Version mismatch",
  "docker.version": "Version",
  "docker.versionMatch": "Matches Core",
  "docker.versionMismatch": "Differs from Core",
  "docker.versionUnknown": "Unknown version",
  "docker.versionDisabled": "Disabled",
  "docker.coreCountValue": "{count} cores",

  // System / periphery information
  "docker.systemInfo": "System information",
  "docker.peripheryInfo": "Periphery information",
  "docker.hostName": "Hostname",
  "docker.os": "Operating system",
  "docker.kernel": "Kernel",
  "docker.cpuBrand": "CPU",
  "docker.cpuArch": "Architecture",
  "docker.coreCount": "Cores",
  "docker.totalMemory": "Total memory",
  "docker.totalDisk": "Total disk",
  "docker.statsPollingRate": "Stats polling",
  "docker.publicIp": "Public IP",
  "docker.connected": "Connected",
  "docker.notConnected": "Not connected",
  "docker.peripheryDocker": "Periphery Docker",
  "docker.peripheryTerminals": "Periphery terminals",
  "docker.peripheryVersion": "Periphery version",

  // Server config sections
  "docker.sectionGeneral": "General",
  "docker.enabledDescription": "Whether Core manages this Server at all.",
  "docker.sectionAuth": "Authentication",
  "docker.autoRotateKeys": "Auto-rotate keys",
  "docker.autoRotateKeysDescription":
    "Let Periphery rotate its key pair when the pinned key is rejected.",
  "docker.sectionAddress": "Address",
  "docker.address": "Address",
  "docker.addressDescription": "The `host:port` Core uses to reach Periphery.",
  "docker.insecureTls": "Insecure TLS",
  "docker.insecureTlsDescription":
    "Accept a self-signed certificate from Periphery. Turn off once the certificate is trusted.",
  "docker.externalAddress": "External address",
  "docker.externalAddressDescription":
    "Address Periphery advertises to Core. Leave empty to use the address above.",
  "docker.regionDescription": "Where this Server runs.",
  "docker.regionPlaceholder": "region",
  "docker.sectionDisks": "Disks",
  "docker.ignoreMounts": "Ignore mounts",
  "docker.ignoreMountsDescription":
    "Mount points left out of disk usage and disk alerts (a scratch volume, for example).",
  "docker.sectionMonitoring": "Monitoring",
  "docker.statsMonitoring": "Stats monitoring",
  "docker.statsMonitoringDescription":
    "Poll system stats from Periphery. Off means no charts and no threshold alerts.",
  "docker.sectionPruning": "Pruning",
  "docker.autoPrune": "Auto-prune",
  "docker.autoPruneDescription":
    "Prune unused Docker images when disk usage crosses the critical threshold.",
  "docker.sectionLinks": "Links",
  "docker.links": "Links",
  "docker.linksDescription": "Quick links shown on the Server's header.",
  "docker.sectionAlerts": "Alerts",
  "docker.sectionAlertsDescription":
    "Which Server events raise an alert. The thresholds below apply to CPU, memory and disk.",
  "docker.sendUnreachableAlerts": "Alert when unreachable",
  "docker.sendUnreachableAlertsDescription": "Alert when Core cannot reach Periphery.",
  "docker.sendVersionMismatchAlerts": "Alert on version mismatch",
  "docker.sendVersionMismatchAlertsDescription":
    "Alert when Periphery's version differs from Core's.",
  "docker.sectionCpuAlerts": "CPU alerts",
  "docker.sendCpuAlerts": "CPU alerts",
  "docker.cpuWarning": "CPU warning %",
  "docker.cpuWarningDescription": "CPU usage that raises a warning alert.",
  "docker.cpuCritical": "CPU critical %",
  "docker.cpuCriticalDescription": "CPU usage that raises a critical alert.",
  "docker.sectionMemAlerts": "Memory alerts",
  "docker.sendMemAlerts": "Memory alerts",
  "docker.memWarning": "Memory warning %",
  "docker.memWarningDescription": "Memory usage that raises a warning alert.",
  "docker.memCritical": "Memory critical %",
  "docker.memCriticalDescription": "Memory usage that raises a critical alert.",
  "docker.sectionDiskAlerts": "Disk alerts",
  "docker.sendDiskAlerts": "Disk alerts",
  "docker.diskWarning": "Disk warning %",
  "docker.diskWarningDescription": "Disk usage that raises a warning alert.",
  "docker.diskCritical": "Disk critical %",
  "docker.diskCriticalDescription": "Disk usage that raises a critical alert.",
  "docker.sectionMaintenance": "Maintenance windows",
  "docker.maintenanceDescription":
    "Windows that mute alerts while maintenance runs. Monitoring keeps running.",
  "docker.configUnreachableHint":
    "This Server is not answering, so its config is shown read-only.",

  // Server unreachable / docker tab
  "docker.serverUnreachable": "Server unreachable",
  "docker.serverUnreachableHint":
    "Periphery is not answering. Live container data stays hidden until it reconnects.",
  "docker.allContainersStopped": "All containers are stopped",

  // Server table
  "docker.noServers": "No servers found.",
  "docker.serverResources": "Resources",
  "docker.tags": "Tags",
  "docker.moreTags": "More tags",

  // Public key flow
  "docker.peripheryPublicKey": "Periphery public key",
  "docker.pubkeyPlaceholder": "Paste the public key",
  "docker.pubkeyConfirmed": "Public key confirmed",
  "docker.rotateKeys": "Rotate keys",
  "docker.rotateKeysHint":
    "Generate a new key pair on Periphery and pin it here.",
  "docker.postQuantumRemovalHint":
    "Removing the pinned key clears the post-quantum attempt.",
  "docker.attemptedKey": "Attempted public key",
  "docker.confirmPubkeyTitle": "Confirm Periphery public key",
  "docker.confirmPubkeyBody":
    "Core has not seen this key before. Confirm it only if you trust the Server.",
  "docker.invalidPubkey": "Invalid public key",
  "docker.invalidPubkeyHint": "Expected an OpenSSH or PEM public key.",

  // Docker tables
  "docker.driver": "Driver",
  "docker.scope": "Scope",
  "docker.ipamDriver": "IPAM driver",
  "docker.attachable": "Attachable",
  "docker.unused": "Unused",
  "docker.systemNetwork": "System network",
  "docker.searchImages": "Search images…",
  "docker.searchNetworks": "Search networks…",
  "docker.searchVolumes": "Search volumes…",

  // Docker batch actions
  "docker.startAllContainers": "Start all containers",
  "docker.startContainers": "Start containers",
  "docker.stopAllContainers": "Stop all containers",
  "docker.stopContainers": "Stop containers",
  "docker.stopAllConfirm": "Stop all containers on this Server?",
  "docker.restartAllContainers": "Restart all containers",
  "docker.restartContainers": "Restart containers",
  "docker.restartAllConfirm": "Restart all containers on this Server?",
  "docker.pauseAllContainers": "Pause all containers",
  "docker.pauseContainers": "Pause containers",
  "docker.pauseAllConfirm": "Pause all containers on this Server?",
  "docker.unpauseAllContainers": "Unpause all containers",
  "docker.unpauseContainers": "Unpause containers",

  // Create network
  "docker.createNetwork": "Create network",
  "docker.createNetworkSubtitle": "A Docker network on this Server",
  "docker.createNetworkNameHint": "Lowercase, unique on this Server",
  "docker.networkCreated": "Network created",
  "docker.networkNameInvalid": "Invalid network name",
};

/** Interpolate `{token}` placeholders, leaving unknown tokens visible. */
function interpolate(template: string, params?: TranslationParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined || value === null ? match : String(value);
  });
}

/**
 * Translate a Server-slice key, falling back to the English table above when
 * no dictionary defines it. Reads the reactive locale through `t`, so a
 * language switch still re-renders.
 */
export function tr(key: string, params?: TranslationParams): string {
  if (hasTranslation(key)) return t(key, params);
  return interpolate(SERVER_LABEL_FALLBACK[key] ?? key, params);
}
