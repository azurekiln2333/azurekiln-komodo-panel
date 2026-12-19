/**
 * The panel's toast queue: one reactive store, rendered by
 * `ui/ToastStack.vue`. Messages are shown for a few seconds, errors
 * longer, and can be dismissed by hand.
 */

import { computed, readonly, shallowRef } from "vue";

export type ToastKind = "info" | "success" | "warning" | "error";

export interface Toast {
  id: number;
  message: string;
  kind: ToastKind;
  /** The title shown above the message, when given. */
  title?: string;
  /** When it was pushed (ms). */
  createdAt: number;
}

const DEFAULT_DURATION: Record<ToastKind, number> = {
  info: 4_000,
  success: 4_000,
  warning: 7_000,
  error: 10_000,
};

/** Shown toasts, oldest first. */
const items = shallowRef<Toast[]>([]);
const timers = new Map<number, ReturnType<typeof setTimeout>>();
let nextId = 0;

/** The reactive toast list (read only: push through `toast`). */
export const toasts = readonly(items);

/** Pushes a toast, returning its id. */
export function toast(
  message: string,
  kind: ToastKind = "info",
  durationMs?: number,
): number {
  const id = ++nextId;
  const entry: Toast = {
    id,
    message,
    kind,
    createdAt: Date.now(),
  };
  items.value = [...items.value, entry];
  const duration = durationMs ?? DEFAULT_DURATION[kind];
  if (duration > 0) {
    timers.set(
      id,
      setTimeout(() => dismissToast(id), duration),
    );
  }
  return id;
}

/** A toast with a title above its message (eg. a request's error). */
export function toastWithTitle(
  title: string,
  message: string,
  kind: ToastKind = "error",
  durationMs?: number,
) {
  const id = ++nextId;
  items.value = [
    ...items.value,
    { id, message, kind, title, createdAt: Date.now() },
  ];
  const duration = durationMs ?? DEFAULT_DURATION[kind];
  if (duration > 0) {
    timers.set(
      id,
      setTimeout(() => dismissToast(id), duration),
    );
  }
  return id;
}

/** Removes a toast by id. */
export function dismissToast(id: number) {
  const timer = timers.get(id);
  if (timer !== undefined) {
    clearTimeout(timer);
    timers.delete(id);
  }
  items.value = items.value.filter((entry) => entry.id !== id);
}

/** Removes every toast (eg. on sign out). */
export function clearToasts() {
  for (const timer of timers.values()) clearTimeout(timer);
  timers.clear();
  items.value = [];
}

// Convenience wrappers so call sites read plainly.
export const toastSuccess = (message: string, durationMs?: number) =>
  toast(message, "success", durationMs);
export const toastError = (message: string, durationMs?: number) =>
  toast(message, "error", durationMs);
export const toastWarning = (message: string, durationMs?: number) =>
  toast(message, "warning", durationMs);
export const toastInfo = (message: string, durationMs?: number) =>
  toast(message, "info", durationMs);

/** A `ref` of the toast count, for `aria-live` regions / badges. */
export const toastCount = computed(() => items.value.length);
