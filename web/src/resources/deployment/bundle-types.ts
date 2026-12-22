import type { Component } from "vue";

/**
 * The contract every resource bundle satisfies. Owned by the shared
 * resources slice (`@/resources/shared/types` on the shared branch);
 * re-declared here as a structural type so the Deployment folder
 * type-checks standalone — same approach as `build/bundle-types.ts`.
 */
export interface RequiredResourceComponents {
  useListItem?: (id: string | undefined, ...rest: never[]) => unknown;
  useFull?: (id: string) => unknown;
  useResourceLinks?: (resource: never) => string[] | undefined;
  useDashboardSummaryData?: () => unknown;
  useLatestRun?: (id: string) => unknown;
  Description?: Component | (() => string);
  New?: Component;
  BatchExecutions?: Component;
  Table?: Component;
  Icon?: Component;
  State?: Component;
  ResourcePageHeader?: Component;
  Config?: Component;
  /** The whole button group as one component (`id`). */
  Executions?: Component;
  /** The bundle's `Config` is its own full tab set; the page renders it directly. */
  ownsBodyTabs?: boolean;
  Info?: Record<string, Component>;
  Versions?: Component;
  Stats?: Component;
  stateIntention?: (state: never) => string;
}
