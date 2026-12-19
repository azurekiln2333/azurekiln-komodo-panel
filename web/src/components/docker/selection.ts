/**
 * The row selection of the docker tables, keyed `${server_id} ${name}`.
 *
 * One selection per docker type, shared between a table and the batch
 * execution menu that acts on it — including the global `/containers`
 * page, whose rows come from several servers at once. Rows picked on
 * another page (or before a filter changed) must not be acted on unseen,
 * so a table publishes the keys of the rows it is actually showing and
 * the getter narrows the selection to those (`keepRowSelection`).
 *
 * The selection lives in a module-level `reactive` map rather than in
 * `localStorage`: it is transient UI state, and a stale selection
 * surviving a reload would arm a destructive batch action.
 */
import { computed, reactive, watchEffect, type ComputedRef } from "vue";
import { keepRowSelection } from "@/lib/docker-selection";
import type { DockerResourceType } from "./types";

/** A docker table row's selection key (`dockerSelectKey`). */
function selectKey(serverId: string | undefined, name: string | undefined) {
  return `${serverId} ${name}`;
}

const selected = reactive<Record<DockerResourceType, string[]>>({
  Container: [],
  Network: [],
  Image: [],
  Volume: [],
});

/** The keys of the rows each type's visible table currently shows. */
const visibleRows = reactive<Record<DockerResourceType, string[]>>({
  Container: [],
  Network: [],
  Image: [],
  Volume: [],
});

/** Replaces the selection of `type` (a table's select-all / clear). */
export function setDockerSelection(
  type: DockerResourceType,
  keys: string[],
): void {
  selected[type] = keepRowSelection(keys, visibleRows[type]);
}

/** Toggles one row of `type`. */
export function toggleDockerSelection(
  type: DockerResourceType,
  key: string,
): void {
  const current = selected[type];
  selected[type] = current.includes(key)
    ? current.filter((item) => item !== key)
    : [...current, key];
}

/** Clears the selection of `type` (after a batch ran, or a delete). */
export function clearDockerSelection(type: DockerResourceType): void {
  selected[type] = [];
}

/**
 * Publishes the keys of the rows a table shows, dropping anything that is
 * no longer a row (a deleted container, a row filtered out, a page change
 * on `/containers`).
 */
export function useDockerVisibleRows(
  type: DockerResourceType,
  rowKeys: () => string[],
): void {
  const keys = computed(rowKeys);
  const track = () => {
    visibleRows[type] = keys.value;
    const kept = keepRowSelection(selected[type], visibleRows[type]);
    if (kept !== selected[type]) selected[type] = kept;
  };
  // `computed` already dedupes: only run when the key list changes.
  watchEffect(track);
}

/**
 * The selection of `type`, narrowed to the rows `rowKeys` shows.
 *
 * `rowKeys` is optional: without it (the batch menu, rendered beside the
 * table) the selection is returned as stored, which the table keeps
 * honest through `useDockerVisibleRows`.
 */
export function useDockerSelection(
  type: DockerResourceType,
  rowKeys?: () => string[],
): {
  selected: ComputedRef<string[]>;
  setSelected: (keys: string[]) => void;
  clear: () => void;
} {
  const selectedRef = computed(() =>
    rowKeys
      ? keepRowSelection(selected[type], rowKeys())
      : [...selected[type]],
  );
  return {
    selected: selectedRef,
    setSelected: (keys: string[]) => {
      selected[type] = rowKeys ? keepRowSelection(keys, rowKeys()) : keys;
    },
    clear: () => clearDockerSelection(type),
  };
}

export { selectKey as dockerSelectKey };
