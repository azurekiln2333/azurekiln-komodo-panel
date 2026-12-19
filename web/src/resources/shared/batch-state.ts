/**
 * Shared state + small helpers for the shared resource engine.
 */
import { computed, ref, type Ref } from "vue";
import { Types } from "@/api/komodo-client";
import type { UsableResource } from "@/lib/targets";

/** Templates query behavior persisted per browser. */
export const TEMPLATES_STORAGE_KEY = "azurekiln.komodo.templates-query";

/** Update-available filter, shared across stack + deployment tables. */
export const filterUpdateAvailable = ref(false);

export function useFilterByUpdateAvailable(): [Ref<boolean>, () => void] {
  return [
    filterUpdateAvailable,
    () => {
      filterUpdateAvailable.value = !filterUpdateAvailable.value;
    },
  ];
}

/** The selected resource names per type (batch executions operate on them). */
const selectedByType = ref<Record<string, string[]>>({});

export function useSelectedResources(
  type: UsableResource,
): [Ref<string[]>, (next: string[]) => void] {
  const list = computed<string[]>({
    get: () => selectedByType.value[type] ?? [],
    set: (value) => {
      selectedByType.value = { ...selectedByType.value, [type]: value };
    },
  });
  const set = (next: string[]) => {
    list.value = next;
  };
  return [list, set];
}

/** The templates query behavior, persisted per browser. */
export function useTemplatesQueryBehavior(): [
  Ref<Types.TemplatesQueryBehavior>,
  (next: Types.TemplatesQueryBehavior) => void,
] {
  const stored = ref<Types.TemplatesQueryBehavior>(defaultTemplatesQuery());
  const set = (next: Types.TemplatesQueryBehavior) => {
    stored.value = next;
    setTemplatesQuery(next);
  };
  return [stored, set];
}

/** The default templates query behavior (exclude templates from lists). */
export function defaultTemplatesQuery(): Types.TemplatesQueryBehavior {
  try {
    const raw = localStorage.getItem(TEMPLATES_STORAGE_KEY);
    if (
      raw === Types.TemplatesQueryBehavior.Include ||
      raw === Types.TemplatesQueryBehavior.Exclude ||
      raw === Types.TemplatesQueryBehavior.Only
    ) {
      return raw;
    }
  } catch {
    // storage unavailable
  }
  return Types.TemplatesQueryBehavior.Exclude;
}

export function setTemplatesQuery(value: Types.TemplatesQueryBehavior) {
  try {
    localStorage.setItem(TEMPLATES_STORAGE_KEY, value);
  } catch {
    // storage unavailable
  }
}
