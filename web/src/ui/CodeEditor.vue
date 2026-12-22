<script setup lang="ts">
/**
 * Lazy Monaco editor wrapper.
 *
 * `monaco-editor` is a multi-megabyte dependency and nothing on the login or
 * dashboard path needs it, so it is imported inside `ensureMonaco()` on first
 * mount of an editor. The editor theme follows `useTheme().resolved` — it is
 * re-applied when the user flips light/dark without remounting.
 *
 * `v-model` is one-way (value in, `update:value` out) with a guard so the
 * `onDidChangeModelContent` echo from our own `setValue` cannot loop.
 */
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useI18n } from "@/i18n";
import { useTheme } from "@/lib/theme";
import { loadMonaco } from "@/monaco";

type MonacoModule = typeof import("monaco-editor");
type IStandaloneCodeEditor = import("monaco-editor").editor.IStandaloneCodeEditor;

const props = withDefaults(
  defineProps<{
    modelValue: string;
    language?: string;
    readOnly?: boolean;
    /** Editor height in CSS pixels. */
    height?: number;
    /** Shown when the value is empty. */
    placeholder?: string;
    /** Passed through to `monaco.editor.create`. */
    minimap?: boolean;
  }>(),
  {
    language: "plaintext",
    readOnly: false,
    height: 360,
    minimap: false,
  },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void;
  (e: "save"): void;
}>();

const container = ref<HTMLElement | null>(null);
const loading = ref(true);
const failed = ref(false);

let monacoModule: MonacoModule | null = null;
let editor: IStandaloneCodeEditor | null = null;
let suppressChange = false;
let resizeObserver: ResizeObserver | null = null;
let disposables: Array<{ dispose: () => void }> = [];

const { resolved } = useTheme();
const { t } = useI18n();

async function ensureMonaco(): Promise<MonacoModule> {
  if (monacoModule) return monacoModule;
  monacoModule = await loadMonaco();
  return monacoModule;
}

function themeName(): string {
  return resolved.value === "dark" ? "vs-dark" : "vs";
}

function clampHeight(): number {
  return Math.max(160, props.height);
}

async function mountEditor() {
  if (!container.value) return;
  loading.value = true;
  failed.value = false;

  try {
    const monaco = await ensureMonaco();
    if (!container.value) return;

    editor = monaco.editor.create(container.value, {
      value: props.modelValue,
      language: props.language,
      theme: themeName(),
      readOnly: props.readOnly,
      automaticLayout: true,
      minimap: { enabled: props.minimap },
      fontSize: 13,
      fontFamily: '"JetBrains Mono", "SF Mono", "Cascadia Code", Consolas, monospace',
      lineNumbersMinChars: 3,
      scrollBeyondLastLine: false,
      smoothScrolling: true,
      padding: { top: 10, bottom: 10 },
      scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
    });

    disposables.push(
      editor.onDidChangeModelContent(() => {
        if (suppressChange || !editor) return;
        emit("update:modelValue", editor.getValue());
      }),
    );

    if (!props.readOnly) {
      // `addCommand` returns the command id (a string), not a disposable:
      // `addAction` gives one we can dispose with the rest.
      disposables.push(
        editor.addAction({
          id: "azurekiln.save",
          label: "Save",
          keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter],
          run: () => {
            emit("save");
          },
        }),
      );
    }

    // Grow with the container instead of re-measuring on every keystroke.
    resizeObserver = new ResizeObserver(() => editor?.layout());
    resizeObserver.observe(container.value);
  } catch (error) {
    console.error(error);
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.modelValue,
  (value) => {
    if (!editor || editor.getValue() === value) return;
    suppressChange = true;
    editor.setValue(value);
    suppressChange = false;
  },
);

watch(
  () => props.language,
  (language) => {
    if (!editor || !monacoModule) return;
    const model = editor.getModel();
    if (model) monacoModule.editor.setModelLanguage(model, language);
  },
);

watch(
  () => props.readOnly,
  (readOnly) => {
    editor?.updateOptions({ readOnly });
  },
);

watch(resolved, (mode) => {
  monacoModule?.editor.setTheme(mode === "dark" ? "vs-dark" : "vs");
});

onMounted(mountEditor);

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  disposables.forEach((d) => d.dispose());
  disposables = [];
  editor?.dispose();
  editor = null;
  monacoModule = null;
});

defineExpose({ getEditor: () => editor });
</script>

<template>
  <div class="ak-editor-frame" :style="{ height: `${clampHeight()}px` }">
    <div ref="container" class="ak-editor-host" />

    <div v-if="loading" class="ak-editor-loading" role="status">
      <svg
        class="ak-icon ak-spin"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.5"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <path d="M21 12a9 9 0 1 1-6.2-8.56" />
      </svg>
      {{ t("common.loading") }}
    </div>

    <div v-else-if="failed" class="ak-editor-loading">
      <span>{{ t("common.editorFailed") }}</span>
    </div>

    <div v-if="$slots.overlay" class="ak-editor-copy">
      <slot name="overlay" />
    </div>
  </div>
</template>
