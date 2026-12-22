<script lang="ts">
/**
 * The default component, also exported under its own name: the pages use
 * both `import ResourceMultiSelector from` and
 * `import { ResourceMultiSelector } from`.
 */
export { default as ResourceMultiSelector } from "./ResourceMultiSelector.vue";
</script>

<script setup lang="ts">
/**
 * Multi select over resource names, using server side term search
 * (`limit: 10`) instead of pulling the full resource list. With `byId` the
 * values are resource ids (shown by their names), eg. for a list Core stores
 * by id.
 *
 * Ported from `komodo-main/ui/src/resources/multi-selector.tsx`.
 *
 */
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { X } from "@/ui/ak-icons";
import { Types } from "@/api/komodo-client";
import type { UsableResource } from "@/lib/targets";
import { fmtResourceType } from "@/lib/formatting";
import { resourceMultiSelectOptions } from "@/lib/resource-options";
import { useDebouncedTermSearch, useRead } from "@/lib/hooks";
import { readData } from "./query";
import { useI18n } from "@/i18n";

const props = withDefaults(
  defineProps<{
    type: UsableResource;
    /** The selected resource names (with `byId`: ids, or names). */
    modelValue: string[];
    templates?: Types.TemplatesQueryBehavior;
    placeholder?: string;
    disabled?: boolean;
    /** The values are ids (new picks), shown by the resources' names. */
    byId?: boolean;
    error?: string;
  }>(),
  { templates: Types.TemplatesQueryBehavior.Exclude, byId: false },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: string[]): void;
}>();

const { t } = useI18n();

const { search, setSearch, terms } = useDebouncedTermSearch();

const resourcesQuery = useRead(
  `List${props.type}s` as never,
  () => ({
    query: { templates: props.templates, terms: terms.value },
    limit: 10,
  }) as never,
  { placeholderData: "keepPrevious" },
);
const resources = readData<Types.ResourceListItem<unknown>[]>(
  resourcesQuery as never,
);

const selectedQuery = useRead(
  `List${props.type}s` as never,
  () =>
    ({
      query: {
        names: props.modelValue,
        templates: Types.TemplatesQueryBehavior.Include,
      },
      limit: props.modelValue.length,
    }) as never,
  { enabled: () => props.byId && props.modelValue.length > 0 },
);
const selected = readData<Types.ResourceListItem<unknown>[]>(
  selectedQuery as never,
);

/** The pickable options, keeping every selected value visible. */
const options = computed<Array<{ value: string; label: string }>>(() => {
  const values = props.modelValue;
  if (props.byId) {
    return resourceMultiSelectOptions(
      values,
      selected.value,
      resources.value,
    );
  }
  const names = (resources.value ?? []).map((resource) => resource.name);
  for (const name of values) {
    if (!names.includes(name)) names.push(name);
  }
  return names.map((name) => ({ value: name, label: name }));
});

const open = ref(false);
const root = ref<HTMLElement | null>(null);

/**
 * The chips are only the picked values. `options` also lists what can be
 * picked, so rendering it directly showed every option as selected.
 */
const chips = computed(() =>
  options.value.filter((option) => props.modelValue.includes(option.value)),
);

function add(value: string) {
  if (!value || props.modelValue.includes(value)) return;
  emit("update:modelValue", [...props.modelValue, value]);
  setSearch("");
}

function remove(value: string) {
  emit(
    "update:modelValue",
    props.modelValue.filter((item) => item !== value),
  );
}

function clear() {
  emit("update:modelValue", []);
}

function onDocPointerDown(event: PointerEvent) {
  if (!root.value?.contains(event.target as Node)) open.value = false;
}

onMounted(() => document.addEventListener("pointerdown", onDocPointerDown));
onBeforeUnmount(() =>
  document.removeEventListener("pointerdown", onDocPointerDown),
);

const resolvedPlaceholder = computed(
  () =>
    props.placeholder ??
    t("resources.searchPlaceholder", { type: fmtResourceType(props.type) }),
);
</script>

<template>
  <div ref="root" class="resource-multi-selector">
    <div class="rms-field" :class="{ disabled }" @click="open = true">
      <span v-for="option in chips" :key="option.value" class="rms-chip">
        <span class="ak-truncate">{{ option.label }}</span>
        <button
          v-if="!disabled"
          type="button"
          class="rms-chip-remove"
          :aria-label="t('common.remove')"
          @click.stop="remove(option.value)"
        >
          <X :size="11" />
        </button>
      </span>

      <input
        :value="search"
        class="ak-input is-sm rms-input"
        type="text"
        :disabled="disabled"
        :placeholder="resolvedPlaceholder"
        :aria-label="resolvedPlaceholder"
        :aria-expanded="open"
        autocomplete="off"
        spellcheck="false"
        @input="setSearch(($event.target as HTMLInputElement).value)"
        @focus="open = true"
      />

      <button
        v-if="modelValue.length && !disabled"
        type="button"
        class="rms-clear"
        :aria-label="t('common.clear')"
        :title="t('common.clear')"
        @click.stop="clear"
      >
        <X :size="13" />
      </button>
    </div>

    <Transition name="ak-dropdown-pop">
      <div v-if="open && !disabled" class="rms-pop">
        <button
          v-for="option in options"
          :key="option.value"
          type="button"
          class="rms-option"
          :class="{ picked: modelValue.includes(option.value) }"
          @click="add(option.value)"
        >
          {{ option.label }}
        </button>
        <p v-if="!options.length" class="ak-small ak-muted rms-empty">
          {{ t("common.empty") }}
        </p>
      </div>
    </Transition>

    <p v-if="error" class="ak-small rms-error">{{ error }}</p>
  </div>
</template>

<style scoped>
.resource-multi-selector {
  position: relative;
  width: 100%;
  max-width: 400px;
  min-width: 0;
}

.rms-field {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  min-height: 34px;
  padding: 4px 8px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--panel);
  cursor: text;
}

.rms-field.disabled {
  opacity: 0.6;
  cursor: default;
}

.rms-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 160px;
  padding: 2px 6px;
  border-radius: var(--radius-xs);
  background: var(--accent-weak);
  color: var(--accent-text);
  font-size: 12px;
}

.rms-chip-remove {
  display: inline-grid;
  place-items: center;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
  opacity: 0.7;
}

.rms-chip-remove:hover {
  opacity: 1;
}

.rms-input {
  flex: 1 1 100px;
  min-width: 80px;
  padding: 2px 0;
  border: 0;
  background: transparent;
  outline: none;
}

.rms-input:focus {
  outline: none;
}

.rms-clear {
  display: inline-grid;
  place-items: center;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--muted);
  cursor: pointer;
}

.rms-pop {
  position: absolute;
  z-index: 40;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  max-height: 240px;
  overflow: auto;
  padding: 6px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius);
  background: var(--panel);
  box-shadow: var(--shadow-pop, 0 12px 32px rgb(15 23 42 / 18%));
}

.rms-option {
  display: block;
  width: 100%;
  padding: 6px 8px;
  border: 0;
  border-radius: var(--radius-xs);
  background: transparent;
  color: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.rms-option:hover,
.rms-option.picked {
  background: var(--hover);
}

.rms-empty {
  padding: 10px 8px;
  text-align: center;
}

.rms-error {
  margin-top: 4px;
  color: var(--danger);
}
</style>
