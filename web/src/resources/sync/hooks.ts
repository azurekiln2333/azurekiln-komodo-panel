/**
 * Remembered view of the Resource Sync page tabs.
 *
 * One remembered view for every Sync page (`tabsViewKey("resource-sync")`),
 * validated against the tabs the current sync actually shows: the Info
 * view is hidden for a UI-defined sync (its file editor is the Config
 * tab), the Commit view exists only in managed mode, and the Execute
 * view only when there is something to execute.
 */
import { computed, ref, toValue, watch, type ComputedRef, type MaybeRefOrGetter } from "vue";
import { resourceSyncNoChanges } from "@/lib/sync";
import { tabsViewKey } from "@/lib/tabs";
import { Types } from "@/api/komodo-client";

export type ResourceSyncTabsView = "Config" | "Info" | "Execute" | "Commit";

const STORAGE_KEY = tabsViewKey("resource-sync");

function readStoredView(): ResourceSyncTabsView {
  try {
    if (typeof localStorage === "undefined") return "Config";
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === "Config" || raw === "Info" || raw === "Execute" || raw === "Commit") {
      return raw;
    }
  } catch {
    /* storage unavailable */
  }
  return "Config";
}

function writeStoredView(view: ResourceSyncTabsView) {
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(STORAGE_KEY, view);
  } catch {
    /* storage unavailable */
  }
}

export function useResourceSyncTabsView(
  sync: MaybeRefOrGetter<Types.ResourceSync | undefined>,
  /** The Info view is disabled (no Write or Inspect on the Sync). */
  infoDisabled: MaybeRefOrGetter<boolean> = false,
): {
  view: ComputedRef<ResourceSyncTabsView>;
  setView: (next: ResourceSyncTabsView) => void;
  hideInfo: ComputedRef<boolean>;
  showExecute: ComputedRef<boolean>;
  showCommit: ComputedRef<boolean>;
} {
  const resolved = computed(() => toValue(sync));
  const disabled = computed(() => toValue(infoDisabled));
  const stored = ref<ResourceSyncTabsView>(readStoredView());

  const hideInfo = computed(() =>
    resolved.value?.config?.files_on_host
      ? false
      : resolved.value?.config?.file_contents
        ? true
        : false,
  );

  const showCommit = computed(() => !!resolved.value && !resourceSyncNoChanges(resolved.value));

  const showExecute = computed(
    () =>
      showCommit.value ||
      !!resolved.value?.info?.pending_deploys?.length ||
      !!resolved.value?.info?.pending_error ||
      !!resolved.value?.info?.pending_deploy_error,
  );

  const view = computed<ResourceSyncTabsView>(() => {
    const current = stored.value;
    if (current === "Info" && (hideInfo.value || disabled.value)) return "Config";
    if (
      (current === "Execute" && !showExecute.value) ||
      (current === "Commit" && !showCommit.value)
    ) {
      if (
        (resolved.value?.config?.files_on_host ||
          resolved.value?.config?.repo ||
          resolved.value?.config?.linked_repo) &&
        !disabled.value
      ) {
        return "Info";
      }
      return "Config";
    }
    if (current === "Commit" && !resolved.value?.config?.managed) return "Execute";
    return current;
  });

  const setView = (next: ResourceSyncTabsView) => {
    stored.value = next;
    writeStoredView(next);
  };

  // The stored view is shared across syncs: a remembered "Info" must stay
  // valid when navigating to a sync which has no Info tab.
  watch(view, (next) => {
    if (next !== stored.value) {
      stored.value = next;
      writeStoredView(next);
    }
  });

  return { view, setView, hideInfo, showExecute, showCommit };
}

