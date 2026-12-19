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
 */
import { computed, nextTick, ref, watch } from "vue";
import { useI18n } from "@/i18n";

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
  <div ref="wrap" class="picker">
    <button
      :id="id"
      class="input picker-field"
      :class="{ 'is-open': open, mono }"
      type="button"
      :disabled="disabled"
      :aria-haspopup="true"
      :aria-expanded="open"
      @click="open ? closePicker() : openPicker()"
    >
      <span class="picker-value" :class="{ placeholder: !selected }">
        {{ selected ? selected.label : (placeholder ?? t("common.select")) }}
      </span>
      <span v-if="clearable && selected" class="picker-clear" role="button" :aria-label="t('common.clear')" @click.stop="clear">
        <svg
          class="icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
        >
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      </span>
      <svg
        v-else
        class="icon picker-chevron"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </button>

    <Transition name="dropdown-pop">
      <div v-if="open" class="picker-pop" role="listbox">
        <div class="picker-search">
          <input
            ref="searchInput"
            v-model="query"
            class="input sm"
            type="text"
            :placeholder="t('common.search')"
            :aria-label="t('common.search')"
            @keydown="onKey"
          />
        </div>

        <div ref="listEl" class="picker-list thin-scroll">
          <button
            v-for="(option, index) in filtered"
            :key="option.value"
            class="picker-option"
            :class="{
              selected: option.value === modelValue,
              active: index === activeIndex,
            }"
            type="button"
            role="option"
            :data-index="index"
            :aria-selected="option.value === modelValue"
            :disabled="option.disabled"
            @mouseenter="activeIndex = index"
            @click="choose(option)"
          >
            <span class="picker-option-label">{{ option.label }}</span>
            <span v-if="option.sublabel" class="picker-option-sub mono">
              {{ option.sublabel }}
            </span>
          </button>

          <p v-if="!filtered.length" class="picker-empty small muted">
            {{ emptyLabel ?? t("common.noResults") }}
          </p>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.picker {
  position: relative;
  display: block;
  min-width: 0;
}

.picker-field {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  text-align: left;
  cursor: pointer;
}

.picker-field:disabled {
  cursor: not-allowed;
}

.picker-value {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.picker-value.placeholder {
  color: var(--faint);
}

.picker-field .icon {
  color: var(--muted);
  transition: transform 140ms ease;
}

.picker-field.is-open .picker-chevron {
  transform: rotate(180deg);
}

.picker-clear {
  display: inline-grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 6px;
  color: var(--muted);
}

.picker-clear:hover {
  background: var(--panel-3);
  color: var(--text);
}

.picker-pop {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 40;
  width: 100%;
  min-width: 240px;
  overflow: hidden;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius);
  background: var(--panel);
  box-shadow: var(--shadow-pop);
}

.picker-search {
  padding: 8px;
  border-bottom: 1px solid var(--border);
}

.picker-list {
  display: grid;
  gap: 2px;
  max-height: 260px;
  overflow-y: auto;
  padding: 6px;
}

.picker-option {
  display: grid;
  gap: 1px;
  width: 100%;
  min-width: 0;
  padding: 7px 9px;
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--text);
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.picker-option.active,
.picker-option:hover:not(:disabled) {
  background: var(--hover);
}

.picker-option.selected {
  background: var(--accent-weak);
  color: var(--accent-text);
  font-weight: 600;
}

.picker-option:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.picker-option-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.picker-option-sub {
  color: var(--muted);
  font-size: 11px;
}

.picker-empty {
  padding: 12px 8px;
  text-align: center;
}

@media (prefers-reduced-motion: reduce) {
  .picker-field .icon {
    transition: none;
  }
}
</style>
