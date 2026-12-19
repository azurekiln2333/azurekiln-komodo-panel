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
      class="icon-btn"
      type="button"
      :aria-label="t('common.back')"
      :title="t('common.back')"
      @click="emit('back')"
    >
      <svg
        class="icon"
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
          class="rename-input"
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
            class="icon"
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

    <div v-if="$slots.actions" class="entity-header-actions">
      <slot name="actions" />
    </div>
  </header>
</template>
