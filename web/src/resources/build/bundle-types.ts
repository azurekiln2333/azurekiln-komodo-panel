import type { Component } from "vue";

/**
 * The contract every resource bundle satisfies. Owned by the shared
 * resources slice (`@/resources/shared/types`); re-declared here as a
 * structural type so the four resource folders type-check standalone.
 */
export interface RequiredResourceComponents {
  useListItem?: (id: string | undefined, ...rest: never[]) => unknown;
  useFull?: (id: string) => unknown;
  useResourceLinks?: (resource: never) => string[] | undefined;
  useDashboardSummaryData?: () => unknown;
  useLatestRun?: (id: string) => unknown;
  Description?: Component;
  Icon?: Component;
  Table?: Component;
  State?: Component;
  Config?: Component;
  Executions?: Component;
  RefreshCache?: Component;
  Info?: Component;
  Versions?: Component;
  Stats?: Component;
  stateIntention?: (state: never) => string;
}
