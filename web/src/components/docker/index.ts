/**
 * Barrel for the docker widgets.
 *
 * Import from `@/components/docker` so a page never reaches into a sibling
 * `.vue` path, and so the selection module is the single source of truth
 * for the row-selection keys those widgets share.
 */

export { default as DockerLink } from "./DockerLink.vue";
export { default as ContainerPorts } from "./ContainerPorts.vue";
export { default as LabelsSection } from "./LabelsSection.vue";
export { default as ContainersSection } from "./ContainersSection.vue";
export { default as DockerBatchExecutions } from "./DockerBatchExecutions.vue";
export { default as PruneButton } from "./PruneButton.vue";

export {
  DOCKER_RESOURCE_TYPES,
  DOCKER_ROUTE_SEGMENT,
  type DockerResourceType,
} from "./types";

export {
  clearDockerSelection,
  dockerSelectKey,
  setDockerSelection,
  toggleDockerSelection,
  useDockerSelection,
  useDockerVisibleRows,
} from "./selection";
