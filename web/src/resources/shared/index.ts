/**
 * The shared resource module barrel.
 *
 * `pages/resources`, the shared header pieces and the 11 per-type folders
 * all import from here, so every symbol the engine exposes is reachable
 * from one place (`@/resources/shared`) in addition to the focused module
 * paths (`@/resources/shared/query`, …) they were written against.
 *
 * Components are re-exported by their own name (named + default), matching
 * the per-file `export { default as X }` blocks: `import X from` and
 * `import { X } from` both resolve.
 */
export { default as BatchExecutions } from "./BatchExecutions.vue";
export { default as DeleteResource } from "./DeleteResource.vue";
export { default as NewResourceModal } from "./NewResourceModal.vue";
export { default as NewWithDeployTarget } from "./NewWithDeployTarget.vue";
export { default as RefreshCacheButton } from "./RefreshCacheButton.vue";
export { default as ResourceDataTable } from "./ResourceDataTable.vue";
export { default as ResourceDescription } from "./ResourceDescription.vue";
export { default as ResourceHeader } from "./ResourceHeader.vue";
export { default as ResourceHeaderAction } from "./ResourceHeaderAction.vue";
export { default as ResourceIcon } from "./ResourceIcon.vue";
export { default as ResourceLink } from "./ResourceLink.vue";
export { default as ResourceMultiSelector } from "./ResourceMultiSelector.vue";
export { default as ResourceName } from "./ResourceName.vue";
export { default as ResourceNotFound } from "./ResourceNotFound.vue";
export { default as ResourceSelector } from "./ResourceSelector.vue";
export { default as ResourceSubPage } from "./ResourceSubPage.vue";
export { default as ResourceTable } from "./ResourceTable.vue";
export { default as ResourceTags } from "./ResourceTags.vue";
export { default as TemplateMarker } from "./TemplateMarker.vue";

export {
  allResourceComponents,
  ensureResourceComponents,
  getResourceComponents,
  hasResourceComponents,
  useResourceComponents,
} from "./registry";

export {
  filterUpdateAvailable,
  defaultTemplatesQuery,
  setTemplatesQuery,
  TEMPLATES_STORAGE_KEY,
  useFilterByUpdateAvailable,
  useSelectedResources,
  useTemplatesQueryBehavior,
} from "./batch-state";

export {
  refetchQuery,
  readData,
  readList,
  readPending,
} from "./query";

export {
  useBatchPreview,
  useBatchRequest,
} from "./batch-preview";
export type { BatchPreview } from "./batch-preview";

export {
  componentSlotEntries,
  isIconGlyph,
} from "./types";
export type {
  AnyResourceQuery,
  RequiredResourceComponents,
  ResourceComponent,
  ResourceComponentMap,
  ResourceComponentSlot,
  ResourceIconGlyph,
  ResourceTypeDependent,
  UsableResource,
} from "./types";
