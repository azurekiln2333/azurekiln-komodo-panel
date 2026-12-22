<template>
  <section class="ak-config-layout">
    <div class="ak-config-layout">
      <slot />
    </div>

    <div v-if="showSaveBar" class="cfg-savebar ak-save-bar" role="region">
      <span class="cfg-savebar-text">
        <template v-if="disabled">{{ t("resources.common.readOnly") }}</template>
        <template v-else-if="dirty">{{
          t("resources.common.unsavedChanges")
        }}</template>
        <template v-else>{{ t("resources.common.noChanges") }}</template>
      </span>
      <div class="cfg-savebar-actions">
        <button
          type="button"
          class="ak-btn is-ghost"
          :disabled="disabled || !dirty || saving"
          @click="emit('reset')"
        >
          {{ t("resources.common.discardChanges") }}
        </button>
        <button
          type="button"
          class="ak-btn is-primary"
          :disabled="disabled || !dirty || saving"
          @click="emit('save')"
        >
          {{ saving ? t("resources.common.saving") : t("resources.common.save") }}
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted } from "vue";
import { useResourceT } from "./use-resource-t";

/**
 * The config page frame: the groups, then the sticky unsaved-changes bar
 * with Save / Reset (disabled while read-only). `Meta+Enter` saves.
 */
const props = withDefaults(
  defineProps<{
    dirty?: boolean;
    saving?: boolean;
    disabled?: boolean;
    /** Hide the bar entirely (eg. a page with nothing to save). */
    showSaveBar?: boolean;
  }>(),
  { dirty: false, saving: false, disabled: false, showSaveBar: true },
);

const emit = defineEmits<{
  save: [];
  reset: [];
}>();

const t = useResourceT();

function onKeydown(event: KeyboardEvent) {
  if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
    event.preventDefault();
    if (!props.disabled && props.dirty && !props.saving) emit("save");
  }
}

if (typeof window !== "undefined") {
  onMounted(() => window.addEventListener("keydown", onKeydown));
  onBeforeUnmount(() => window.removeEventListener("keydown", onKeydown));
}
</script>

<style scoped>
.cfg-savebar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-width: 0;
}

.cfg-savebar-text {
  flex: 1 1 200px;
  min-width: 0;
  color: var(--ak-muted);
  font-size: var(--ak-fs-small);
}

.cfg-savebar-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
</style>
