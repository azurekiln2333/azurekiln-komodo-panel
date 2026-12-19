/**
 * Page-level confirm dialog state.
 *
 * `ConfirmModal` is a controlled dialog (`open` + `@confirm`), but the
 * settings / user / credential tables raise their confirmations from row
 * buttons, where a per-row `<ConfirmModal>` would mount one dialog per row.
 * The pages therefore keep one dialog mounted and `ask(...)` it with the row's
 * copy and the action to run on confirm.
 *
 * ```ts
 * const { open, state, ask, close, confirm } = useConfirmDialog();
 * ask({ title: t("common.delete"), message: name }, () => del.mutate({ name }));
 * ```
 */
import { computed, ref } from "vue";

export interface ConfirmState {
  title: string;
  message?: string;
  confirmLabel?: string;
  danger?: boolean;
}

interface PendingConfirm {
  state: ConfirmState;
  run: () => void;
}

export function useConfirmDialog() {
  const pending = ref<PendingConfirm | null>(null);

  const open = computed(() => pending.value !== null);
  const state = computed<ConfirmState>(() => pending.value?.state ?? { title: "" });

  /** Show the dialog; `run` is called once the operator confirms. */
  function ask(next: ConfirmState, run: () => void) {
    pending.value = { state: next, run };
  }

  function close() {
    pending.value = null;
  }

  function confirm() {
    const action = pending.value?.run;
    pending.value = null;
    action?.();
  }

  return { open, state, ask, close, confirm };
}
