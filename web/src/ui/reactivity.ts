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
import { customRef, type Ref } from "vue";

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

/**
 * localStorage-backed ref.
 *
 * Built with `customRef` so the returned object IS a Vue ref
 * (`isRef(...) === true`, `__v_isRef` present). A hand-rolled
 * `{ get value, set value }` object type-cast to `Ref<T>` reads fine inside
 * TypeScript but is invisible to Vue's template unwrapping: passing it to a
 * `collapsed?: boolean` prop delivers the object itself (always truthy)
 * instead of the boolean, which is what locked the sidebar into its collapsed
 * rail while `.layout` stayed full width.
 */
export function useStoredRef<T>(key: string, initial: T): Ref<T> {
  return customRef<T>((track, trigger) => {
    let state = initial;

    try {
      const raw = localStorage.getItem(key);
      if (raw != null) {
        const parsed = JSON.parse(raw) as T;
        if (parsed != null) state = parsed;
      }
    } catch {
      // Private mode, quota, or a hand-edited entry: keep the default.
    }

    return {
      get() {
        track();
        return state;
      },
      set(next: T) {
        state = next;
        trigger();
        try {
          localStorage.setItem(key, JSON.stringify(next));
        } catch {
          // Persisting a UI preference is best-effort.
        }
      },
    };
  });
}

/** A boolean preference, with its own storage key namespace. */
export function useStoredBoolean(key: string, initial = false): Ref<boolean> {
  return useStoredRef<boolean>(key, initial);
}
