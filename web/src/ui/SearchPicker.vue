<script setup lang="ts">
/**
 * Searchable single-select picker.
 *
 * Replaces a native `<select>` where the option list is long (Servers, Repos,
 * Secrets, providers). The field is a button; clicking opens a filter box and
 * a scrollable option list, keyboard navigable with Up/Down/Enter/Escape.
 *
 * `options` are `{ value, label, sublabel? }`; the selected value's label is
 * shown in the field, and `placeholder` when nothing is selected.
 *
 * Markup and motion come from `@azurekiln/webui`: `.ak-input` for the field,
 * `.ak-menu` / `.ak-menu-item` for the popup, `ak-dropdown-pop` for the
 * transition.
 */
import { computed, nextTick, ref, watch } from "vue";
import { useI18n } from "@/i18n";
import { ChevronDown, X } from "@/ui/ak-icons";

export interface PickerOption {
  value: string;
  label: string;
  /** Optional dim second line (id under name, domain under provider). */
  sublabel?: string;
  disabled?: boolean;
}

const props = withDefaults(
  defineProps<{
    options: PickerOption[];
    modelValue: string | null | undefined;
    placeholder?: string;
    /** Allow clearing back to "none". */
    clearable?: boolean;
    disabled?: boolean;
    /** Shown when the list is filtered empty. */
    emptyLabel?: string;
    /** Id for label association. */
    id?: string;
    /** Render the field text in monospace (ids/hashes). */
    mono?: boolean;
  }>(),
  { clearable: false, disabled: false },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void;
  (e: "select", value: string): void;
}>();

const { t } = useI18n();

const open = ref(false);
const query = ref("");
const activeIndex = ref(0);
const wrap = ref<HTMLElement | null>(null);
const searchInput = ref<HTMLInputElement | null>(null);
const listEl = ref<HTMLElement | null>(null);

const selected = computed(
  () => props.options.find((option) => option.value === props.modelValue) ?? null,
);

const filtered = computed(() => {
  const needle = query.value.trim().toLowerCase();
  if (!needle) return props.options;
  return props.options.filter(
    (option) =>
      option.label.toLowerCase().includes(needle) ||
      option.sublabel?.toLowerCase().includes(needle),
  );
});

function openPicker() {
  if (props.disabled) return;
  open.value = true;
  query.value = "";
  activeIndex.value = Math.max(
    0,
    props.options.findIndex((option) => option.value === props.modelValue),
  );
  nextTick(() => searchInput.value?.focus());
}

function closePicker() {
  open.value = false;
  query.value = "";
}

function choose(option: PickerOption) {
  if (option.disabled) return;
  emit("update:modelValue", option.value);
  emit("select", option.value);
  closePicker();
}

function clear() {
  emit("update:modelValue", "");
  closePicker();
}

function onKey(event: KeyboardEvent) {
  if (event.key === "Escape") {
    event.preventDefault();
    closePicker();
    return;
  }
  if (event.key === "ArrowDown") {
    event.preventDefault();
    activeIndex.value = Math.min(filtered.value.length - 1, activeIndex.value + 1);
    scrollActiveIntoView();
    return;
  }
  if (event.key === "ArrowUp") {
    event.preventDefault();
    activeIndex.value = Math.max(0, activeIndex.value - 1);
    scrollActiveIntoView();
    return;
  }
  if (event.key === "Enter") {
    event.preventDefault();
    const option = filtered.value[activeIndex.value];
    if (option) choose(option);
  }
}

function scrollActiveIntoView() {
  nextTick(() => {
    listEl.value
      ?.querySelector<HTMLElement>(`[data-index="${activeIndex.value}"]`)
      ?.scrollIntoView({ block: "nearest" });
  });
}

watch(query, () => {
  activeIndex.value = 0;
});

/* Click outside closes, so a dismissed picker never blocks the page. */
function onDocPointerDown(event: PointerEvent) {
  if (!wrap.value?.contains(event.target as Node)) closePicker();
}

watch(open, (isOpen) => {
  if (isOpen) document.addEventListener("pointerdown", onDocPointerDown);
  else document.removeEventListener("pointerdown", onDocPointerDown);
});
</script>

<template>
  <div ref="wrap" class="ak-picker">
    <button
      :id="id"
      class="ak-input ak-picker-field"
      :class="{ 'is-open': open }"
      type="button"
      :disabled="disabled"
      :aria-haspopup="true"
      :aria-expanded="open"
      @click="open ? closePicker() : openPicker()"
    >
      <span
        class="ak-picker-value"
        :class="{ 'is-placeholder': !selected, 'ak-mono': mono }"
      >
        {{ selected ? selected.label : (placeholder ?? t("common.select")) }}
      </span>
      <span
        v-if="clearable && selected"
        class="ak-picker-clear"
        role="button"
        :aria-label="t('common.clear')"
        @click.stop="clear"
      >
        <X :size="14" aria-hidden="true" />
      </span>
      <ChevronDown
        v-else
        class="ak-picker-chevron"
        :size="16"
        aria-hidden="true"
      />
    </button>

    <Transition name="ak-dropdown-pop">
      <div v-if="open" class="ak-menu ak-picker-pop" role="listbox">
        <div class="ak-picker-search">
          <input
            ref="searchInput"
            v-model="query"
            class="ak-input is-sm"
            type="text"
            :placeholder="t('common.search')"
            :aria-label="t('common.search')"
            @keydown="onKey"
          />
        </div>

        <div ref="listEl" class="ak-picker-list ak-scroll">
          <button
            v-for="(option, index) in filtered"
            :key="option.value"
            class="ak-menu-item ak-picker-option"
            :class="{
              'is-active': option.value === modelValue,
              'is-focused': index === activeIndex,
            }"
            type="button"
            role="option"
            :data-index="index"
            :aria-selected="option.value === modelValue"
            :disabled="option.disabled"
            @mouseenter="activeIndex = index"
            @click="choose(option)"
          >
            <span class="ak-picker-option-label">{{ option.label }}</span>
            <span v-if="option.sublabel" class="ak-picker-option-sub ak-mono">
              {{ option.sublabel }}
            </span>
          </button>

          <p v-if="!filtered.length" class="ak-picker-empty ak-small ak-muted">
            {{ emptyLabel ?? t("common.noResults") }}
          </p>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.ak-picker {
  position: relative;
  display: block;
  min-width: 0;
}

.ak-picker-field {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  text-align: left;
  cursor: pointer;
}

.ak-picker-field:disabled {
  cursor: not-allowed;
}

.ak-picker-value {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ak-picker-value.is-placeholder {
  color: var(--ak-faint);
}

.ak-picker-chevron {
  color: var(--ak-muted);
  transition: transform 140ms ease;
}

.ak-picker-field.is-open .ak-picker-chevron {
  transform: rotate(180deg);
}

.ak-picker-clear {
  display: inline-grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 6px;
  color: var(--ak-muted);
}

.ak-picker-clear:hover {
  background: var(--ak-surface-2);
  color: var(--ak-text);
}

.ak-picker-pop {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 40;
  width: 100%;
  min-width: 240px;
  overflow: hidden;
}

.ak-picker-search {
  padding: 8px;
  border-bottom: 1px solid var(--ak-border);
}

.ak-picker-list {
  display: grid;
  gap: 2px;
  max-height: 260px;
  overflow-y: auto;
  padding: 6px;
}

.ak-picker-option {
  display: grid;
  gap: 1px;
  width: 100%;
  min-width: 0;
}

.ak-picker-option.is-focused {
  background: var(--ak-hover);
}

.ak-picker-option.is-active {
  color: var(--ak-accent);
  font-weight: 600;
}

.ak-picker-option-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ak-picker-option-sub {
  color: var(--ak-muted);
  font-size: 11px;
}

.ak-picker-empty {
  padding: 12px 8px;
  text-align: center;
}

@media (prefers-reduced-motion: reduce) {
  .ak-picker-chevron {
    transition: none;
  }
}
</style>
