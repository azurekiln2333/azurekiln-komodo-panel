<script setup lang="ts">
/**
 * Multi-select tag picker (resource create / edit forms).
 *
 * A chip row plus an inline "add tag" input: typing an unknown name offers to
 * create it, which is how Komodo lets a tag come into existence from the
 * resource form without a detour to Settings.
 */
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useI18n } from "@/i18n";

export interface TagOption {
  id: string;
  name: string;
  color?: string;
}

const props = withDefaults(
  defineProps<{
    /** Selected tag ids. */
    modelValue: string[];
    /** All known tags. */
    options: TagOption[];
    disabled?: boolean;
    /** Allow creating a tag by name (emits `create`). */
    creatable?: boolean;
  }>(),
  { disabled: false, creatable: true },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: string[]): void;
  (e: "create", name: string): void;
}>();

const { t } = useI18n();

const open = ref(false);
const filter = ref("");
const root = ref<HTMLElement | null>(null);

const selected = computed(() =>
  props.modelValue.map((id) => props.options.find((tag) => tag.id === id) ?? { id, name: id }),
);

const available = computed(() => {
  const needle = filter.value.trim().toLowerCase();
  return props.options
    .filter((tag) => !props.modelValue.includes(tag.id))
    .filter((tag) => !needle || tag.name.toLowerCase().includes(needle));
});

const canCreate = computed(
  () =>
    props.creatable &&
    filter.value.trim().length > 0 &&
    !props.options.some((tag) => tag.name.toLowerCase() === filter.value.trim().toLowerCase()),
);

function add(id: string) {
  if (!id || props.modelValue.includes(id)) return;
  emit("update:modelValue", [...props.modelValue, id]);
  filter.value = "";
}

function remove(id: string) {
  emit(
    "update:modelValue",
    props.modelValue.filter((tagId) => tagId !== id),
  );
}

function create() {
  const name = filter.value.trim();
  if (!name) return;
  emit("create", name);
  filter.value = "";
}

function onDocPointerDown(event: PointerEvent) {
  if (!root.value?.contains(event.target as Node)) open.value = false;
}

onMounted(() => document.addEventListener("pointerdown", onDocPointerDown));
onBeforeUnmount(() =>
  document.removeEventListener("pointerdown", onDocPointerDown),
);
</script>

<template>
  <div ref="root" class="ak-menu-wrap tags-selector-wrap" @focusin="open = true" @focusout="open = false">
    <div class="ak-row tags-selector">
      <span v-for="tag in selected" :key="tag.id" class="ak-tag" :style="{ '--ak-tag-color': tag.color }">
        <span class="ak-tag-dot" aria-hidden="true" />
        <span class="ak-truncate">{{ tag.name }}</span>
        <button
          v-if="!disabled"
          class="tags-remove"
          type="button"
          :aria-label="t('tags.removeTag')"
          @click="remove(tag.id)"
        >
          ×
        </button>
      </span>

      <input
        v-model="filter"
        class="ak-input is-sm tags-input"
        type="text"
        :disabled="disabled"
        :placeholder="t('tags.addPlaceholder')"
        :aria-label="t('tags.addPlaceholder')"
        :aria-expanded="open"
        @keydown.enter.prevent="canCreate ? create() : undefined"
      />
    </div>

    <Transition name="ak-dropdown-pop">
      <div v-if="open && (available.length || canCreate)" class="ak-menu tags-picker">
        <button
          v-for="tag in available"
          :key="tag.id"
          class="ak-menu-item tags-picker-option"
          type="button"
          @click="add(tag.id)"
        >
          <span class="ak-tag-dot" :style="{ background: tag.color }" aria-hidden="true" />
          {{ tag.name }}
        </button>

        <button v-if="canCreate" class="ak-menu-item tags-picker-option" type="button" @click="create">
          <span class="ak-badge is-primary is-sm">{{ t("tags.create") }}</span>
          {{ filter.trim() }}
        </button>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.tags-selector-wrap {
  position: relative;
  display: grid;
  gap: 6px;
  min-width: 0;
}

/* Chip row + the add input, wrapping inside a narrow meta column. */
.tags-selector {
  align-items: center;
  min-width: 0;
}

.tags-input {
  flex: 1 1 160px;
  min-width: 120px;
}

.tags-picker {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 30;
  width: min(280px, 100%);
  max-height: 220px;
  overflow-y: auto;
  padding: 6px;
  border: 1px solid var(--ak-border-strong);
  border-radius: var(--ak-radius-md);
  background: var(--ak-surface);
  box-shadow: var(--ak-shadow-pop);
}

.tags-picker-option {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
}

.tags-remove {
  display: inline-grid;
  place-items: center;
  width: 14px;
  height: 14px;
  padding: 0;
  border: 0;
  border-radius: var(--ak-radius-xs);
  background: transparent;
  color: inherit;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  opacity: 0.65;
}

.tags-remove:hover {
  opacity: 1;
  background: color-mix(in srgb, currentColor 18%, transparent);
}
</style>
