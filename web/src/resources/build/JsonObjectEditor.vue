<template>
  <div class="json-editor ak-stack-sm">
    <button type="button" class="ak-btn is-ghost" @click="open">
      {{ buttonLabel }}
    </button>

    <CfgModal v-model="isOpen" :title="title">
      <div class="json-editor-body ak-stack-sm">
        <p v-if="note" class="ak-hint">{{ note }}</p>
        <textarea
          class="ak-textarea json-editor-text"
          :value="text"
          :readonly="disabled"
          rows="14"
          spellcheck="false"
          @input="onInput"
        />
        <p v-if="error" class="json-editor-error">{{ error }}</p>
      </div>
      <template #footer>
        <button type="button" class="ak-btn is-ghost" @click="isOpen = false">
          {{ t("resources.common.cancel") }}
        </button>
        <button
          v-if="!disabled"
          type="button"
          class="ak-btn is-primary"
          @click="commit"
        >
          {{ t("resources.procedure.editor.update") }}
        </button>
      </template>
    </CfgModal>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import CfgModal from "./CfgModal.vue";
import { useResourceT } from "./use-resource-t";

/**
 * Edits a JSON-object config value in a dialog. Invalid JSON keeps the
 * dialog open with the text as typed and says why, instead of throwing.
 */
const props = withDefaults(
  defineProps<{
    title: string;
    value?: Record<string, unknown>;
    buttonLabel: string;
    note?: string;
    disabled?: boolean;
  }>(),
  { value: () => ({}), note: "", disabled: false },
);

const emit = defineEmits<{ update: [value: Record<string, unknown>] }>();
const t = useResourceT();

const isOpen = ref(false);
const text = ref("");
const error = ref("");

function open() {
  text.value = JSON.stringify(props.value ?? {}, undefined, 2);
  error.value = "";
  isOpen.value = true;
}

function onInput(event: Event) {
  text.value = (event.target as HTMLTextAreaElement).value;
  error.value = "";
}

function commit() {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.value);
  } catch (e) {
    error.value = t("resources.procedure.editor.invalidJson", {
      error: e instanceof Error ? e.message : String(e),
    });
    return;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    error.value = t("resources.procedure.editor.mustBeObject");
    return;
  }
  emit("update", parsed as Record<string, unknown>);
  isOpen.value = false;
}
</script>

<style scoped>
.json-editor {
  min-width: 0;
}

.json-editor-body {
  min-width: 0;
}

.json-editor-text {
  width: 100%;
  min-height: 220px;
  font-family: var(--ak-font-mono);
  font-size: var(--ak-fs-small);
  line-height: 1.55;
  resize: vertical;
}

.json-editor-error {
  color: var(--ak-danger);
  font-size: var(--ak-fs-small);
  line-height: 1.5;
  overflow-wrap: anywhere;
}
</style>
