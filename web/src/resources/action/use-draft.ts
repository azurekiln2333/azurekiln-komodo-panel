import { computed, isRef, ref, type Ref } from "vue";
import { useLocalDraft as hookUseLocalDraft } from "@/lib/hooks";

/**
 * Draft state for an Action config form.
 *
 * `@/lib/hooks` `useLocalDraft` returns `{ draft, setDraft, removeDraft }`
 * (its Vue shape, unlike the React version). This adapter accepts that
 * shape, a `[value, setValue]` tuple, or a lone ref, so the Action config
 * works whichever the shared hook settled on.
 */
export function useDraft<T extends object>(opts: {
  key: string;
  defaultValue: T;
  readOnly?: unknown;
}) {
  const raw = hookUseLocalDraft<T>(opts as never) as unknown;

  let state: Ref<T>;
  let apply: (next: T | Partial<T> | ((current: T) => T)) => void;
  let clear: (() => void) | undefined;

  if (raw && typeof raw === "object" && "draft" in (raw as object)) {
    const local = raw as {
      draft: Ref<T>;
      setDraft: (value: T) => void;
      removeDraft: () => void;
    };
    state = local.draft;
    apply = (next) => {
      const current = state.value;
      local.setDraft(
        typeof next === "function"
          ? (next as (c: T) => T)(current)
          : (next as T),
      );
    };
    clear = () => local.removeDraft();
  } else if (Array.isArray(raw) && raw.length >= 2) {
    const first = raw[0] as unknown;
    state = isRef(first) ? (first as Ref<T>) : (ref(first as T) as Ref<T>);
    apply = raw[1] as (next: T | Partial<T> | ((current: T) => T)) => void;
  } else if (isRef(raw)) {
    state = raw as Ref<T>;
    apply = replaceInto(state);
  } else {
    state = ref({ ...opts.defaultValue }) as Ref<T>;
    apply = replaceInto(state);
  }

  const initial = JSON.stringify(opts.defaultValue);
  const dirty = computed(() => JSON.stringify(state.value) !== initial);

  /** Patch (merge) or replace the draft. */
  function set(next: T | Partial<T> | ((current: T) => T)) {
    apply(next);
  }

  /** Throw away every pending change. */
  function reset() {
    const blank = { ...opts.defaultValue };
    state.value = blank;
    clear?.();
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
