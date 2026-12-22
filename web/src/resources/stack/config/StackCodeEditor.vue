<script setup lang="ts">
/**
 * Lazy Monaco editor for the Stack pages.
 *
 * `monaco-editor` is imported on first mount only (the initial login and
 * dashboard bundles stay small), the theme follows the AzureKiln theme, and a
 * plain `<textarea>` keeps the page usable if the editor cannot be loaded
 * (offline banner, blocked chunk).
 *
 * Used for the compose YAML, the environment (`key_value`), the pre/post deploy
 * shell commands, the wrapper and the read-only JSON inspects.
 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import type { editor as MonacoEditor, Uri } from "monaco-editor";
import { useTheme } from "@/lib/theme";
import { loadMonaco, nextModelSequence } from "@/monaco";

export type StackEditorLanguage =
  | "yaml"
  | "json"
  | "shell"
  | "toml"
  | "typescript"
  | "dockerfile"
  | "key_value"
  | "plaintext";

const props = withDefaults(
  defineProps<{
    /** The text shown. `null` renders the editor empty. */
    value?: string | null;
    language?: StackEditorLanguage;
    readOnly?: boolean;
    /** Shown in the editor's tab (the compose file name, a path). */
    filename?: string;
    /** Fixed height; taller editors for compose files. */
    height?: string;
    ariaLabel?: string;
  }>(),
  {
    value: "",
    language: "yaml",
    readOnly: false,
    filename: undefined,
    height: "320px",
    ariaLabel: undefined,
  },
);

const emit = defineEmits<{ (e: "update:value", value: string): void }>();

const { resolved } = useTheme();

const host = ref<HTMLDivElement | null>(null);
const editor = shallowRef<MonacoEditor.IStandaloneCodeEditor | undefined>(undefined);
const monacoApi = shallowRef<typeof import("monaco-editor") | undefined>(undefined);
const failed = ref(false);
const loaded = ref(false);

/** `key_value` is highlighted as a dotenv file by Monaco. */
function monacoLanguage(language: StackEditorLanguage): string {
  switch (language) {
    case "key_value":
      return "ini";
    case "dockerfile":
      return "dockerfile";
    case "shell":
      return "shell";
    default:
      return language;
  }
}

const modelPath = computed(() => {
  if (props.filename) return props.filename;
  const ext =
    props.language === "yaml"
      ? "yaml"
      : props.language === "json"
        ? "json"
        : props.language === "shell"
          ? "sh"
          : props.language === "toml"
            ? "toml"
            : props.language === "typescript"
              ? "ts"
              : props.language === "dockerfile"
                ? "Dockerfile"
                : props.language === "key_value"
                  ? "env"
                  : "txt";
  return `stack-editor.${ext}`;
});

let changeSubscription: { dispose: () => void } | undefined;

/**
 * A unique `inmemory://` URI per model.
 *
 * Monaco's model registry is global and keyed by URI. A fixed URI meant two
 * editors of the same language on one page made the second `createModel`
 * throw `Cannot add model because it already exists`, and that editor fell
 * back to a plain textarea. The sequence is module-level (see
 * `nextModelSequence`) so it is shared across instances; the extension is kept
 * so Monaco still maps the model to the right language.
 */
function modelUri(api: typeof import("monaco-editor")) {
  return api.Uri.parse(
    `inmemory://stack/${modelPath.value}#${nextModelSequence()}`,
  );
}

function applyTheme() {
  const api = monacoApi.value;
  if (!api) return;
  api.editor.setTheme(resolved.value === "dark" ? "azurekiln-dark" : "azurekiln-light");
}

async function mountEditor() {
  if (!host.value) return;
  try {
    const api = await loadMonaco();
    if (!host.value) return;
    monacoApi.value = api;

    api.editor.defineTheme("azurekiln-light", {
      base: "vs",
      inherit: true,
      rules: [],
      colors: {
        "editor.background": "#ffffff",
        "editor.lineHighlightBackground": "#f2f6fd",
      },
    });
    api.editor.defineTheme("azurekiln-dark", {
      base: "vs-dark",
      inherit: true,
      rules: [],
      colors: {
        "editor.background": "#151c28",
        "editor.lineHighlightBackground": "#202b3b",
      },
    });

    api.languages.register({ id: "ini" });

    const model = api.editor.createModel(
      props.value ?? "",
      monacoLanguage(props.language),
      modelUri(api) as unknown as Uri,
    );

    const instance = api.editor.create(host.value, {
      model,
      readOnly: props.readOnly,
      automaticLayout: true,
      minimap: { enabled: false },
      scrollBeyondLastLine: false,
      fontSize: 13,
      fontFamily:
        'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace',
      tabSize: 2,
      lineNumbersMinChars: 3,
      renderLineHighlight: "line",
      wordWrap: "on",
      scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
      ariaLabel: props.ariaLabel,
    });

    changeSubscription = instance.onDidChangeModelContent(() => {
      emit("update:value", instance.getValue());
    });

    editor.value = instance;
    applyTheme();
    loaded.value = true;
  } catch (error) {
    console.error(error);
    failed.value = true;
  }
}

onMounted(() => {
  void mountEditor();
});

onBeforeUnmount(() => {
  changeSubscription?.dispose();
  editor.value?.getModel()?.dispose();
  editor.value?.dispose();
  editor.value = undefined;
});

// A new value from outside (a draft reset, a refresh) replaces the model text
// without echoing the edit back to the parent.
watch(
  () => props.value,
  (value) => {
    const instance = editor.value;
    if (!instance) return;
    const next = value ?? "";
    if (instance.getValue() !== next) instance.setValue(next);
  },
);

watch(
  () => props.readOnly,
  (readOnly) => editor.value?.updateOptions({ readOnly }),
);

watch(
  () => props.language,
  (language) => {
    const api = monacoApi.value;
    const model = editor.value?.getModel();
    if (!api || !model) return;
    api.editor.setModelLanguage(model, monacoLanguage(language));
  },
);

watch(resolved, applyTheme);

function onFallbackInput(event: Event) {
  emit("update:value", (event.target as HTMLTextAreaElement).value);
}
</script>

<template>
  <div class="ak-editor-frame stack-editor" :style="{ '--editor-height': height }">
    <!-- The host must exist on mount so `mountEditor` can pass it to Monaco;
         hiding it until `loaded` avoids a flash of the raw container. -->
    <div ref="host" class="ak-editor-host" :style="{ display: loaded ? undefined : 'none' }" />
    <div v-if="failed" class="stack-editor-fallback">
      <textarea
        class="ak-code-input ak-mono ak-scroll"
        :value="value ?? ''"
        :readonly="readOnly"
        :aria-label="ariaLabel"
        spellcheck="false"
        @input="onFallbackInput"
      />
    </div>
    <div v-else-if="!loaded" class="ak-editor-loading" role="status">
      <span class="stack-editor-spinner" aria-hidden="true" />
    </div>
  </div>
</template>

<style scoped>
.stack-editor {
  min-width: 0;
}

.stack-editor :deep(.ak-editor-host),
.stack-editor .stack-editor-fallback,
.stack-editor .ak-editor-loading {
  height: var(--editor-height, 320px);
  min-height: 120px;
}

.stack-editor-fallback textarea {
  width: 100%;
  height: 100%;
  padding: 10px 12px;
  resize: vertical;
  font-size: 12.5px;
  line-height: 1.55;
  background: var(--panel);
  color: var(--text);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
}

.ak-editor-loading {
  display: grid;
  place-items: center;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--panel-2);
}

.stack-editor-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid var(--border-strong);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: stack-editor-spin 0.75s linear infinite;
}

@keyframes stack-editor-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .stack-editor-spinner {
    animation: none;
  }
}
</style>
