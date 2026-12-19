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
  <div ref="root" class="tags-selector-wrap" @focusin="open = true" @focusout="open = false">
    <div class="tags-selector">
      <span v-for="tag in selected" :key="tag.id" class="tag-badge" :style="{ '--tag-color': tag.color }">
        <span class="tag-dot" aria-hidden="true" />
        <span class="truncate">{{ tag.name }}</span>
        <button
          v-if="!disabled"
          class="tag-remove"
          type="button"
          :aria-label="t('tags.removeTag')"
          @click="remove(tag.id)"
        >
          ×
        </button>
      </span>

      <input
        v-model="filter"
        class="input sm tags-input"
        type="text"
        :disabled="disabled"
        :placeholder="t('tags.addPlaceholder')"
        :aria-label="t('tags.addPlaceholder')"
        :aria-expanded="open"
        @keydown.enter.prevent="canCreate ? create() : undefined"
      />
    </div>

    <Transition name="dropdown-pop">
      <div v-if="open && (available.length || canCreate)" class="tags-picker-pop">
        <button
          v-for="tag in available"
          :key="tag.id"
          class="tags-picker-option"
          type="button"
          @click="add(tag.id)"
        >
          <span class="tag-dot" :style="{ background: tag.color }" aria-hidden="true" />
          {{ tag.name }}
        </button>

        <button v-if="canCreate" class="tags-picker-option" type="button" @click="create">
          <span class="pill sm accent">{{ t("tags.create") }}</span>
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

.tags-input {
  flex: 1 1 160px;
  min-width: 120px;
}

.tags-picker-pop {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 30;
  width: min(280px, 100%);
  max-height: 220px;
  overflow-y: auto;
  padding: 6px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius);
  background: var(--panel);
  box-shadow: var(--shadow-pop);
}

.tag-remove {
  display: inline-grid;
  place-items: center;
  width: 14px;
  height: 14px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: inherit;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  opacity: 0.65;
}

.tag-remove:hover {
  opacity: 1;
  background: color-mix(in srgb, currentColor 18%, transparent);
}

.tag-dot {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--tag-color, var(--muted));
}
</style>
