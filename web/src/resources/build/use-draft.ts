import { computed, isRef, ref, type Ref } from "vue";
import { useLocalDraft as hookUseLocalDraft } from "@/lib/hooks";

/**
 * Draft state for a resource config form.
 *
 * `@/lib/hooks` `useLocalDraft` is the shared, per-user draft store and its
 * Vue shape is `[value, setValue]` with `value` a `Ref<T>`. A slice landing
 * before that hook is merged should still compile and behave, so this
 * adapter also accepts a plain object or `{ value, set }`. Everything the
 * four resource configs need (patch, replace, reset, dirty) lives here, so
 * the shape is handled in exactly one place.
 */
export function useDraft<T extends object>(opts: {
  key: string;
  defaultValue: T;
  readOnly?: unknown;
}) {
  const raw = hookUseLocalDraft<T>(opts as never) as unknown;

  let state: Ref<T>;
  let apply: (next: T | Partial<T> | ((current: T) => T)) => void;

  if (Array.isArray(raw) && raw.length >= 2) {
    const first = raw[0] as unknown;
    state = isRef(first) ? (first as Ref<T>) : (ref(first as T) as Ref<T>);
    apply = raw[1] as (next: T | Partial<T> | ((current: T) => T)) => void;
  } else if (isRef(raw)) {
    state = raw as Ref<T>;
    apply = replaceInto(state);
  } else if (
    raw &&
    typeof raw === "object" &&
    typeof (raw as { set?: unknown }).set === "function"
  ) {
    const record = raw as { value: T; set: (n: unknown) => void };
    state = ref(record.value) as Ref<T>;
    apply = (next) => record.set(next);
  } else {
    state = ref({ ...opts.defaultValue }) as Ref<T>;
    apply = replaceInto(state);
  }

  const initial = JSON.stringify(opts.defaultValue);
  const dirty = computed(() => JSON.stringify(state.value) !== initial);

  /** Patch (merge), replace wholesale, or derive from the current draft. */
  function set(next: T | Partial<T> | ((current: T) => T)) {
    apply(next);
  }

  /** Throw away every pending change. */
  function reset() {
    const blank = { ...opts.defaultValue };
    state.value = blank;
    apply(blank);
  }

  return { value: state, set, reset, dirty };
}

/** A local-only setter, used when the hook gave no setter to call. */
function replaceInto<T extends object>(state: Ref<T>) {
  return (next: T | Partial<T> | ((current: T) => T)) => {
    if (typeof next === "function") {
      state.value = (next as (current: T) => T)(state.value);
    } else {
      state.value = { ...state.value, ...(next as Partial<T>) } as T;
    }
  };
}
