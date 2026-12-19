/**
 * The Stack execution buttons, one per Core execution, plus the shared
 * primitives they are built on.
 *
 * Each button renders nothing when its execution doesn't apply to the Stack's
 * current state (see `../actions.ts`), so a page can list them all.
 */
export { default as DeployStack } from "./DeployStack.vue";
export { default as DeployStackIfChanged } from "./DeployStackIfChanged.vue";
export { default as PullStack } from "./PullStack.vue";
export { default as StartStopStack } from "./StartStopStack.vue";
export { default as PauseUnpauseStack } from "./PauseUnpauseStack.vue";
export { default as RestartStack } from "./RestartStack.vue";
export { default as DestroyStack } from "./DestroyStack.vue";
export { default as CheckStackForUpdate } from "./CheckStackForUpdate.vue";
export { default as RefreshStackCache } from "./RefreshStackCache.vue";

export {
  useStackExecutionScope,
  useStackBusy,
  useStackExecution,
  type StackExecutable,
  type StackActionStateLike,
} from "./use-execution";
