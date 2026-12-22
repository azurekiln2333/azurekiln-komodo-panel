<script setup lang="ts">
/**
 * Side-by-side Monaco diff (Komodo "compare" flows: draft vs saved config,
 * file from repo vs file on host).
 *
 * Shares the lazy `monaco-editor` module with `CodeEditor`, so opening a diff
 * after an editor never downloads it twice.
 */
import { onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useI18n } from "@/i18n";
import { useTheme } from "@/lib/theme";
import { loadMonaco } from "@/monaco";

type MonacoModule = typeof import("monaco-editor");
type IStandaloneDiffEditor = import("monaco-editor").editor.IStandaloneDiffEditor;

const props = withDefaults(
  defineProps<{
    original: string;
    modified: string;
    language?: string;
    height?: number;
    /** Stack the two panes vertically instead of side by side. */
    inline?: boolean;
  }>(),
  { language: "plaintext", height: 420, inline: false },
);

const { t } = useI18n();
const { resolved } = useTheme();

const container = ref<HTMLElement | null>(null);
const loading = ref(true);
const failed = ref(false);

let monacoModule: MonacoModule | null = null;
let editor: IStandaloneDiffEditor | null = null;
let resizeObserver: ResizeObserver | null = null;

function themeName(): string {
  return resolved.value === "dark" ? "vs-dark" : "vs";
}

async function mountDiff() {
  if (!container.value) return;
  loading.value = true;
  failed.value = false;

  try {
    if (!monacoModule) monacoModule = await loadMonaco();
    if (!container.value) return;

    editor = monacoModule.editor.createDiffEditor(container.value, {
      readOnly: true,
      theme: themeName(),
      automaticLayout: true,
      renderSideBySide: !props.inline,
      minimap: { enabled: false },
      fontSize: 13,
      fontFamily: '"JetBrains Mono", "SF Mono", "Cascadia Code", Consolas, monospace',
      scrollBeyondLastLine: false,
      smoothScrolling: true,
    });

    editor.setModel({
      original: monacoModule.editor.createModel(props.original, props.language),
      modified: monacoModule.editor.createModel(props.modified, props.language),
    });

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
  () => [props.original, props.modified, props.language] as const,
  ([original, modified, language]) => {
    if (!editor || !monacoModule) return;
    const models = editor.getModel();
    if (!models) return;
    if (models.original.getValue() !== original) {
      models.original.setValue(original);
    }
    if (models.modified.getValue() !== modified) {
      models.modified.setValue(modified);
    }
    monacoModule.editor.setModelLanguage(models.original, language);
    monacoModule.editor.setModelLanguage(models.modified, language);
  },
);

watch(resolved, (mode) => {
  monacoModule?.editor.setTheme(mode === "dark" ? "vs-dark" : "vs");
});

onMounted(mountDiff);

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  const models = editor?.getModel();
  editor?.dispose();
  models?.original.dispose();
  models?.modified.dispose();
  editor = null;
  monacoModule = null;
});
</script>

<template>
  <div class="ak-editor-frame" :style="{ height: `${Math.max(200, height)}px` }">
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
  </div>
</template>
