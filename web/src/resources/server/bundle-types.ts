/**
 * The Server bundle's own contract.
 *
 * The shared `@/resources/shared/types` slice is owned by another wave; this
 * folder re-declares the shape it satisfies so the Server resource
 * type-checks on its own, the same way `resources/build/bundle-types.ts`
 * does for the Build slice. Both are structural, so the registry in
 * `@/resources/index.ts` accepts this bundle once the shared file lands,
 * without a single change here.
 *
 * Unlike the Build slice's minimal version, this one is generic over the
 * config / info / list-item types: the Server bundle exposes a keyed `Info`
 * map and a keyed `Executions` map (the resource header renders one badge
 * per `Info` entry and one button per `Executions` entry), which a
 * `Component`-only contract could not express.
 */
import type { Component } from "vue";

/** The per-type `Info` badges the resource header renders. */
export interface ServerInfoComponents {
  ServerVersion: Component;
  PublicIp: Component;
  Cpu: Component;
  LoadAvg: Component;
  Memory: Component;
  Disk: Component;
  Err: Component;
  ConfirmServerPubkey: Component;
}

/** The batch / maintenance actions the header renders. */
export interface ServerExecutionComponents {
  StartAll: Component;
  RestartAll: Component;
  PauseAll: Component;
  UnpauseAll: Component;
  StopAll: Component;
  PruneBuildx: Component;
  PruneSystem: Component;
}

/**
 * One resource type's component bundle.
 *
 * `useListItem` / `useFull` / `useResourceLinks` are the data half: the
 * generic table and header call them to resolve a row and its links. The
 * rest are components.
 */
export interface RequiredResourceComponents<
  Config = unknown,
  Info = unknown,
  ListItemInfo = unknown,
> {
  /** The batched list item of a resource. */
  useListItem: (id: string | undefined, useName?: boolean) => unknown;
  /** The full resource (config + info), polled while its page is open. */
  useFull: (id: string) => unknown;
  /** The quick links configured on the resource. */
  useResourceLinks: (resource: { config?: { links?: string[] } } | undefined) => string[] | undefined;
  /** The one-line pitch above the list. */
  Description: Component;
  /** The "New <Type>" dialog. */
  New: Component;
  /** The list table. */
  Table: Component;
  /** The batch action bar above the list. */
  BatchExecutions?: Component;
  /** The list / header icon. */
  Icon: Component;
  /** The state chip. */
  State: Component;
  /** The resource page header. */
  ResourcePageHeader: Component;
  /** The page's tab strip (this is what the page renders as its main body). */
  Config: Component;
  /** The info badges under the header. */
  Info: ServerInfoComponents;
  /** The batch / maintenance actions. */
  Executions: ServerExecutionComponents;
  /** The bundle's `Config` is its own full tab set; the page renders it directly. */
  ownsBodyTabs?: boolean;
  /** Phantom pins, so an unused type parameter is still visible to readers. */
  __config?: Config;
  __info?: Info;
  __listItemInfo?: ListItemInfo;
}
