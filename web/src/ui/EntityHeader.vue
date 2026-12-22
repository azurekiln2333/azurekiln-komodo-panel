<script setup lang="ts">
/**
 * Resource / entity header: icon, title with inline rename, status pills,
 * subtitle line and the action cluster.
 *
 * Inline rename is opt-in (`renamable`): double-clicking the title (or
 * pressing the pencil button) swaps it for an input; Enter commits, Escape
 * cancels, blur commits. Emits `rename` with the trimmed new name and lets the
 * parent decide whether the write succeeded — the old name stays rendered until
 * the parent's data actually changes, so a rejected rename snaps back.
 */
import { computed, nextTick, ref } from "vue";
import { useI18n } from "@/i18n";
import IconBtn from "./IconBtn.vue";

const props = withDefaults(
  defineProps<{
    title: string;
    subtitle?: string;
    /** Whether the pencil / double-click rename is available. */
    renamable?: boolean;
    renamableDisabled?: boolean;
    /** Heading level: `h1` for top-level pages, `h2` inside dialogs. */
    level?: 1 | 2;
  }>(),
  { renamable: false, renamableDisabled: false, level: 1 },
);

const emit = defineEmits<{
  (e: "rename", name: string): void;
  (e: "back"): void;
}>();

const { t } = useI18n();

const editing = ref(false);
const draft = ref("");
const inputEl = ref<HTMLInputElement | null>(null);

function startRename() {
  if (!props.renamable || props.renamableDisabled) return;
  draft.value = props.title;
  editing.value = true;
  nextTick(() => {
    inputEl.value?.focus();
    inputEl.value?.select();
  });
}

function commit() {
  if (!editing.value) return;
  const next = draft.value.trim();
  editing.value = false;
  if (next && next !== props.title) emit("rename", next);
}

function cancel() {
  editing.value = false;
  draft.value = "";
}

function onKey(event: KeyboardEvent) {
  if (event.key === "Enter") {
    event.preventDefault();
    commit();
  } else if (event.key === "Escape") {
    event.preventDefault();
    cancel();
  }
}

const headingTag = computed(() => `h${props.level}`);
</script>

<template>
  <header class="entity-header">
    <button
      v-if="$slots.back"
      class="ak-icon-btn"
      type="button"
      :aria-label="t('common.back')"
      :title="t('common.back')"
      @click="emit('back')"
    >
      <svg
        class="ak-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="m15 18-6-6 6-6" />
      </svg>
    </button>

    <div v-if="$slots.icon" class="entity-header-icon">
      <slot name="icon" />
    </div>

    <div class="entity-header-main">
      <div class="entity-header-title">
        <slot name="eyebrow" />

        <input
          v-if="editing"
          ref="inputEl"
          v-model="draft"
          class="rename-input ak-input is-sm"
          type="text"
          :aria-label="t('common.rename')"
          autocomplete="off"
          spellcheck="false"
          @keydown="onKey"
          @blur="commit"
        />

        <component :is="headingTag" v-else @dblclick="startRename">
          {{ title }}
        </component>

        <IconBtn
          v-if="renamable"
          :label="t('common.rename')"
          size="sm"
          :disabled="renamableDisabled || editing"
          @click="startRename"
        >
          <svg
            class="ak-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
          </svg>
        </IconBtn>

        <slot name="badges" />
      </div>

      <div v-if="subtitle || $slots.subtitle" class="entity-header-sub">
        <slot name="subtitle">{{ subtitle }}</slot>
      </div>
    </div>

    <div v-if="$slots.actions" class="entity-header-actions ak-row">
      <slot name="actions" />
    </div>
  </header>
</template>

<style scoped>
.entity-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 12px;
  min-width: 0;
}

.entity-header-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 40px;
  width: 40px;
  height: 40px;
  border-radius: var(--ak-radius-md);
  background: var(--ak-primary-soft);
  color: var(--ak-primary-text);
}

/* A real basis: a long action row wraps below instead of squeezing the title. */
.entity-header-main {
  flex: 1 1 240px;
  min-width: 0;
}

.entity-header-title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
  color: var(--ak-ink);
  font-size: 18px;
  font-weight: 650;
  line-height: 1.35;
  /* `break-word`, not `anywhere`: `anywhere` also shrinks the min-content
     width, which let the badges squeeze the heading down to one letter per
     line. `break-word` still splits a long unbroken id, but the heading keeps
     its longest-word width. */
  overflow-wrap: break-word;
}

/* The rendered `h1` / `h2` inherits the card title's size and weight
 * instead of the browser default (2em bold). */
.entity-header-title :is(h1, h2, h3, h4, h5, h6) {
  margin: 0;
  font: inherit;
  line-height: inherit;
}

.entity-header-sub {
  margin-top: 2px;
  color: var(--ak-muted);
  font-size: 12.5px;
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.entity-header-actions {
  flex: 0 1 auto;
  max-width: 100%;
  min-width: 0;
}

.rename-input {
  width: auto;
  min-width: 220px;
  max-width: 100%;
}
</style>
