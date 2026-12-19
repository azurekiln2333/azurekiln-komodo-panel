/**
 * Small reactivity helpers shared by the shell and the UI kit.
 *
 * `unwrap` exists because a composable may hand back either a plain value or a
 * ref (`useRead` in `@/lib/hooks` does both depending on the call site), and a
 * component should not have to care which. Reading through `unwrap` keeps the
 * consumption side stable while the producer's shape settles at the Wave 1
 * merge.
 *
 * `useStoredRef` is a localStorage-backed `ref` for the shell's UI
 * preferences (sidebar collapsed, search options). It is deliberately defined
 * here rather than reaching across into `@/lib/hooks` so this slice compiles
 * and tests on its own; the persistence contract (`localStorage`, JSON
 * encoded, tolerant of a missing or corrupt entry) matches the shared hook.
 */
import { ref, type Ref } from "vue";

/** Read a value that may be plain, a ref, or absent. */
export function unwrap<T>(source: unknown): T | undefined {
  if (source == null) return undefined;
  if (typeof source === "object" && "value" in (source as object)) {
    const inner = (source as { value: unknown }).value;
    // A ref holding a ref is not a thing, but a ref holding `undefined` is,
    // and both should read as `undefined` rather than `{}`.
    return inner as T;
  }
  return source as T;
}

/** localStorage-backed ref. */
export function useStoredRef<T>(key: string, initial: T): Ref<T> {
  const state = ref(initial) as Ref<T>;

  try {
    const raw = localStorage.getItem(key);
    if (raw != null) {
      const parsed = JSON.parse(raw) as T;
      if (parsed != null) state.value = parsed;
    }
  } catch {
    // Private mode, quota, or a hand-edited entry: keep the default.
  }

  return {
    get value() {
      return state.value;
    },
    set value(next: T) {
      state.value = next;
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Persisting a UI preference is best-effort.
      }
    },
  } as Ref<T>;
}

/** A boolean preference, with its own storage key namespace. */
export function useStoredBoolean(key: string, initial = false): Ref<boolean> {
  return useStoredRef<boolean>(key, initial);
}
