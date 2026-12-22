<script setup lang="ts">
/**
 * Shared tag filter for list pages.
 *
 * `Shift+T` opens the picker, `Shift+C` clears the selection — the same keys
 * Komodo binds, so a filtered view can be built without the mouse. The
 * selection is a `v-model` of tag ids; the page passes it to `List<Resource>s`
 * as `query.tags`.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import TagBadge from "./TagBadge.vue";
import { TAG_COLORS } from "./tag-colors";

const props = withDefaults(
  defineProps<{
    modelValue?: string[];
    /** Alias of `modelValue`, for call sites that bind `:tags`. */
    tags?: string[];
    /** Show only the chips, no picker (narrow layouts). */
    chipsOnly?: boolean;
  }>(),
  { chipsOnly: false },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: string[]): void;
  /** Alias of `update:modelValue`, for call sites that listen to `@update:tags`. */
  (e: "update:tags", value: string[]): void;
}>();

/** The selected tag ids, whichever prop the call site bound. */
const selectedTags = computed(() => props.modelValue ?? props.tags ?? []);

function commit(next: string[]) {
  emit("update:modelValue", next);
  emit("update:tags", next);
}

const { t } = useI18n();

const open = ref(false);
const root = ref<HTMLElement | null>(null);
const trigger = ref<HTMLElement | null>(null);
const query = ref("");

interface TagRow {
  _id?: { $oid?: string } | string;
  id?: string;
  name?: string;
  color?: string;
}

const tagsQuery = useRead("ListTags", {}) as unknown as { data?: unknown };

function unwrap<T>(value: unknown): T | undefined {
  return (value && typeof value === "object" && "value" in value
    ? (value as { value: T }).value
    : value) as T | undefined;
}

function idOf(tag: TagRow): string {
  const raw = tag._id;
  if (typeof raw === "string") return raw;
  return raw?.$oid ?? tag.id ?? "";
}

const allTags = computed(() => unwrap<TagRow[]>(tagsQuery.data) ?? []);

const available = computed(() => {
  const needle = query.value.trim().toLowerCase();
  return allTags.value
    .filter((tag) => !selectedTags.value.includes(idOf(tag)))
    .filter((tag) => !needle || (tag.name ?? "").toLowerCase().includes(needle))
    .map((tag) => ({
      id: idOf(tag),
      name: tag.name ?? "",
      color: tag.color ? TAG_COLORS[tag.color] ?? TAG_COLORS.Slate : undefined,
    }));
});

const selected = computed(() =>
  selectedTags.value.map((id) => {
    const tag = allTags.value.find((candidate) => idOf(candidate) === id);
    return {
      id,
      name: tag?.name,
      color: tag?.color ? TAG_COLORS[tag.color] ?? TAG_COLORS.Slate : undefined,
    };
  }),
);

function add(id: string) {
  if (!id || selectedTags.value.includes(id)) return;
  commit([...selectedTags.value, id]);
}

function remove(id: string) {
  commit(selectedTags.value.filter((tagId) => tagId !== id));
}

function clear() {
  emit("update:modelValue", []);
}

function togglePicker() {
  open.value = !open.value;
  if (open.value) nextTick(() => root.value?.querySelector<HTMLInputElement>("input")?.focus());
}

function onDocPointerDown(event: PointerEvent) {
  if (!root.value?.contains(event.target as Node)) open.value = false;
}

function onKey(event: KeyboardEvent) {
  if (event.metaKey || event.ctrlKey || event.altKey) return;

  if (event.shiftKey && event.key.toUpperCase() === "C") {
    event.preventDefault();
    clear();
    return;
  }

  if (event.shiftKey && event.key.toUpperCase() === "T") {
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable ||
        ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
    ) {
      return;
    }
    event.preventDefault();
    open.value = true;
    nextTick(() => root.value?.querySelector<HTMLInputElement>("input")?.focus());
    return;
  }

  if (event.key === "Escape" && open.value) {
    open.value = false;
    trigger.value?.focus({ preventScroll: true });
  }
}

onMounted(() => {
  document.addEventListener("pointerdown", onDocPointerDown);
  document.addEventListener("keydown", onKey);
});

onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", onDocPointerDown);
  document.removeEventListener("keydown", onKey);
});
</script>

<template>
  <div ref="root" class="tags-filter">
    <div v-if="!chipsOnly" class="tags-filter-picker">
      <button
        ref="trigger"
        class="ak-btn is-sm"
        type="button"
        :aria-expanded="open"
        :aria-label="t('tags.filter')"
        :title="t('tags.filterHint')"
        @click="togglePicker"
      >
        <svg
          class="ak-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M3 6h18M7 12h10M10 18h4" />
        </svg>
        {{ t("tags.filter") }}
      </button>

      <Transition name="ak-dropdown-pop">
        <div v-if="open" class="tags-picker-pop">
          <div class="tags-picker-search">
            <input
              v-model="query"
              class="ak-input is-sm"
              type="text"
              :placeholder="t('tags.search')"
              :aria-label="t('tags.search')"
            />
          </div>
          <div class="tags-picker ak-scroll">
            <button
              v-for="tag in available"
              :key="tag.id"
              class="tags-picker-option"
              type="button"
              @click="add(tag.id)"
            >
              <TagBadge :name="tag.name" :color="tag.color" small />
            </button>
            <p v-if="!available.length" class="ak-small ak-muted tags-picker-empty">
              {{ t("tags.none") }}
            </p>
          </div>
        </div>
      </Transition>
    </div>

    <TagBadge
      v-for="tag in selected"
      :key="tag.id"
      :name="tag.name"
      :color="tag.color"
      removable
      small
      @remove="remove(tag.id)"
    />

    <button
      v-if="selected.length"
      class="ak-btn is-sm is-ghost"
      type="button"
      :aria-label="t('tags.clear')"
      :title="t('tags.clear')"
      @click="clear"
    >
      <svg
        class="ak-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <path d="M18 6 6 18M6 6l12 12" />
      </svg>
      {{ t("tags.clear") }}
    </button>
  </div>
</template>

<style scoped>
.tags-filter {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.tags-filter-picker {
  position: relative;
  display: inline-flex;
}

.tags-picker-pop {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 40;
  width: min(280px, calc(100vw - 32px));
  overflow: hidden;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius);
  background: var(--panel);
  box-shadow: var(--shadow-pop);
}

.tags-picker-search {
  padding: 8px;
  border-bottom: 1px solid var(--border);
}

.tags-picker-empty {
  padding: 12px 8px;
  text-align: center;
}

/* Chip grid of the picker popover. */
.tags-picker {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  max-height: 220px;
  padding: 8px;
  overflow-y: auto;
}

.tags-picker-option {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  padding: 3px 9px;
  border: 1px solid var(--border);
  border-radius: var(--radius-full, 999px);
  background: var(--panel-2);
  color: var(--text-2);
  font-size: 12px;
  font-weight: 550;
  line-height: 1.4;
  cursor: pointer;
  overflow-wrap: anywhere;
}

.tags-picker-option:hover {
  border-color: var(--border-strong);
  color: var(--text);
}
</style>
