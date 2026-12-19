/**
 * Remembered view of the Resource Sync page tabs.
 *
 * One remembered view for every Sync page (`tabsViewKey("resource-sync")`),
 * validated against the tabs the current sync actually shows: the Info
 * view is hidden for a UI-defined sync (its file editor is the Config
 * tab), the Commit view exists only in managed mode, and the Execute
 * view only when there is something to execute.
 */
import { computed, ref, watch } from "vue";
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
  sync: Types.ResourceSync | undefined,
  /** The Info view is disabled (no Write or Inspect on the Sync). */
  infoDisabled = false,
) {
  const stored = ref<ResourceSyncTabsView>(readStoredView());

  const hideInfo = computed(() =>
    sync?.config?.files_on_host ? false : sync?.config?.file_contents ? true : false,
  );

  const showCommit = computed(() => !!sync && !resourceSyncNoChanges(sync));

  const showExecute = computed(
    () =>
      showCommit.value ||
      !!sync?.info?.pending_deploys?.length ||
      !!sync?.info?.pending_error ||
      !!sync?.info?.pending_deploy_error,
  );

  const view = computed<ResourceSyncTabsView>(() => {
    const current = stored.value;
    if (current === "Info" && (hideInfo.value || infoDisabled)) return "Config";
    if (
      (current === "Execute" && !showExecute.value) ||
      (current === "Commit" && !showCommit.value)
    ) {
      if (
        (sync?.config?.files_on_host || sync?.config?.repo || sync?.config?.linked_repo) &&
        !infoDisabled
      ) {
        return "Info";
      }
      return "Config";
    }
    if (current === "Commit" && !sync?.config?.managed) return "Execute";
    return current;
  });

  const setView = (next: ResourceSyncTabsView) => {
    stored.value = next;
    writeStoredView(next);
  };

  // The stored view is shared across syncs: a remembered "Info" must stay
  // valid when navigating to a sync which has no Info tab.
  watch(view, (resolved) => {
    if (resolved !== stored.value) {
      stored.value = resolved;
      writeStoredView(resolved);
    }
  });

  return { view, setView, hideInfo, showExecute, showCommit };
}

