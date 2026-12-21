<script setup lang="ts">
/**
 * Config page frame with a sticky dirty-state save bar.
 *
 * Komodo's resource config pages all follow the same shape: a list of
 * sections, an unsaved draft, and Save / Reset. Rather than each page
 * re-implementing the sticky bar and the `Meta+Enter` shortcut, that lives
 * here and every page passes its draft state in.
 *
 * `dirty` drives the bar; `Meta+Enter` (Ctrl on Windows/Linux) calls `save`
 * unless `saving` or `!dirty`. The bar stays in the flow (position: sticky
 * bottom) so it never covers the last field.
 */
import { computed, onBeforeUnmount, onMounted } from "vue";
import { useI18n } from "@/i18n";

const props = withDefaults(
  defineProps<{
    /** Draft differs from the saved resource. */
    dirty: boolean;
    /** Save request in flight. */
    saving?: boolean;
    /** Disable the save action (permissions, validation). */
    canSave?: boolean;
    /** Disable the reset action. */
    canReset?: boolean;
    /** Multi-line note (e.g. "3 fields changed"). */
    dirtyNote?: string;
    /** Show the sticky bar at all. */
    sticky?: boolean;
  }>(),
  { saving: false, canSave: true, canReset: true, sticky: true },
);

const emit = defineEmits<{
  (e: "save"): void;
  (e: "reset"): void;
}>();

const { t } = useI18n();

const canSaveNow = computed(
  () => props.dirty && !props.saving && props.canSave,
);

function save() {
  if (!canSaveNow.value) return;
  emit("save");
}

function onKeydown(event: KeyboardEvent) {
  if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
  // Never hijack Cmd+Enter inside a modal (confirm dialogs bind it too).
  if (document.querySelector(".ak-modal-backdrop, .modal-backdrop")) return;
  event.preventDefault();
  save();
}

onMounted(() => document.addEventListener("keydown", onKeydown));
onBeforeUnmount(() => document.removeEventListener("keydown", onKeydown));
</script>

<template>
  <div class="ak-config-layout">
    <slot />

    <div v-if="sticky && (dirty || saving)" class="ak-save-bar is-bleed">
      <span class="ak-dirty-note">
        {{ dirtyNote ?? t("common.unsavedChanges") }}
      </span>
      <span class="ak-spacer" />
      <button
        class="ak-btn"
        type="button"
        :disabled="saving || !canReset"
        @click="emit('reset')"
      >
        {{ t("common.reset") }}
      </button>
      <button
        class="ak-btn is-primary"
        type="button"
        :disabled="!canSaveNow"
        :title="t('common.saveShortcut')"
        @click="save"
      >
        <svg
          v-if="saving"
          class="icon ak-icon ak-spin"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <path d="M21 12a9 9 0 1 1-6.2-8.56" />
        </svg>
        <svg
          v-else
          class="icon ak-icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2Z" />
          <path d="M17 21v-8H7v8M7 3v5h8" />
        </svg>
        {{ t("common.save") }}
      </button>
    </div>
  </div>
</template>
