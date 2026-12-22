/**
 * Monaco wiring for the config editors (Compose / Dockerfile / TOML /
 * Action TypeScript / JSON).
 *
 * Monaco is heavy (`monaco-editor` pulls ~2 MB of workers), so this module is
 * only imported from editor components and everything below is lazy and
 * idempotent: `ensureMonacoConfigured()` may be called from any number of
 * editors and registers the languages, themes and compiler options exactly
 * once.
 *
 * Themes read the panel's CSS custom properties (`--panel-2`, `--text`,
 * `--border`, `--muted`) so the editor follows `useTheme()` without a
 * second source of truth. `defineTheme` only accepts concrete colors, so the
 * resolved values are read from `getComputedStyle` at registration time and
 * re-applied when the theme mode changes.
 */

import type { editor as MonacoEditor, languages as MonacoLanguages } from "monaco-editor";

import EditorWorker from "monaco-editor/esm/vs/editor/editor.worker?worker";
import JsonWorker from "monaco-editor/esm/vs/language/json/json.worker?worker";
import TsWorker from "monaco-editor/esm/vs/language/typescript/ts.worker?worker";
import CssWorker from "monaco-editor/esm/vs/language/css/css.worker?worker";
import HtmlWorker from "monaco-editor/esm/vs/language/html/html.worker?worker";

/** `CompletionItemKind` is an enum inside the lazily imported namespace. */
type CompletionItemKind = import("monaco-editor").languages.CompletionItemKind;
const COMPLETION_KEYWORD = 14 as unknown as CompletionItemKind;

/** The Monaco namespace, loaded once. */
type MonacoApi = {
  editor: typeof MonacoEditor;
  languages: typeof MonacoLanguages;
};

export const MONACO_LIGHT_THEME = "azurekiln-light";
export const MONACO_DARK_THEME = "azurekiln-dark";

/** The languages the panel's editors can switch between. */
export const EDITOR_LANGUAGES = Object.freeze({
  yaml: "yaml",
  dockerfile: "dockerfile",
  toml: "toml",
  typescript: "typescript",
  json: "json",
  plaintext: "plaintext",
} as const);

export type EditorLanguage = (typeof EDITOR_LANGUAGES)[keyof typeof EDITOR_LANGUAGES];

/** Fallbacks used when the CSS custom properties are not resolvable yet. */
const FALLBACK = Object.freeze({
  "azurekiln-light": {
    background: "#f6f8fc",
    foreground: "#191c1e",
    border: "#e1e7f1",
    muted: "#61708a",
  },
  "azurekiln-dark": {
    background: "#1b2432",
    foreground: "#eaf0fa",
    border: "#2b374b",
    muted: "#a1b0c7",
  },
});

let monacoPromise: Promise<MonacoApi> | undefined;
let configured = false;

/** Read a CSS custom property, trimmed, with a fallback. */
function cssVar(name: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

/** The current palette, from `--panel-2` / `--text` / `--border` / `--muted`. */
export function editorPalette() {
  return {
    light: {
      background: cssVar("--panel-2", FALLBACK["azurekiln-light"].background),
      foreground: cssVar("--text", FALLBACK["azurekiln-light"].foreground),
      border: cssVar("--border", FALLBACK["azurekiln-light"].border),
      muted: cssVar("--muted", FALLBACK["azurekiln-light"].muted),
    },
    dark: {
      background: cssVar("--panel-2", FALLBACK["azurekiln-dark"].background),
      foreground: cssVar("--text", FALLBACK["azurekiln-dark"].foreground),
      border: cssVar("--border", FALLBACK["azurekiln-dark"].border),
      muted: cssVar("--muted", FALLBACK["azurekiln-dark"].muted),
    },
  };
}

/**
 * A minimal TOML Monarch tokenizer: tables, array tables, keys, strings,
 * numbers, booleans, datetimes and comments.
 */
function registerToml(monaco: MonacoApi) {
  const { languages } = monaco;
  if (languages.getLanguages().some((language) => language.id === "toml")) return;

  languages.register({ id: "toml", extensions: [".toml"], aliases: ["TOML", "toml"] });
  languages.setMonarchTokensProvider("toml", {
    defaultToken: "",
    tokenPostfix: ".toml",
    keywords: ["true", "false"],
    tokenizer: {
      root: [
        [/^\s*\[\[.*?\]\]/, "type.identifier"],
        [/^\s*\[.*?\]/, "type.identifier"],
        [/#.*$/, "comment"],
        [/"""/, { token: "string", next: "@multiBasic" }],
        [/'''/, { token: "string", next: "@multiLiteral" }],
        [/"([^"\\]|\\.)*"/, "string"],
        [/'[^']*'/, "string"],
        [/\b\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?)?\b/, "number.date"],
        [/[+-]?\b\d[\d_]*(\.[\d_]+)?([eE][+-]?\d+)?\b/, "number"],
        [/\b(true|false)\b/, "keyword"],
        [/^\s*[A-Za-z0-9_.-]+(?=\s*=)/, "variable"],
        [/=/, "operator"],
        [/[{}[\],]/, "delimiter"],
      ],
      multiBasic: [
        [/"""/, { token: "string", next: "@pop" }],
        [/[\s\S]/, "string"],
      ],
      multiLiteral: [
        [/'''/, { token: "string", next: "@pop" }],
        [/[\s\S]/, "string"],
      ],
    },
  });

  // Completion of the keys the panel actually edits.
  languages.registerCompletionItemProvider("toml", {
    provideCompletionItems: (model, position) => {
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };
      return {
        suggestions: [
          "[[services]]",
          "[build]",
          "[deploy]",
          "restart",
          "image",
          "command",
          "environment",
          "ports",
        ].map((label) => ({
          label,
          kind: COMPLETION_KEYWORD,
          insertText: label,
          range,
        })),
      };
    },
  });
}

/** Register the two panel themes from the current palette. */
function registerThemes(monaco: MonacoApi) {
  const palette = editorPalette();

  monaco.editor.defineTheme(MONACO_LIGHT_THEME, {
    base: "vs",
    inherit: true,
    rules: [
      { token: "comment", foreground: palette.light.muted, fontStyle: "italic" },
      { token: "type.identifier", foreground: "0052cc", fontStyle: "bold" },
      { token: "variable", foreground: "2467d2" },
      { token: "string", foreground: "1a7f37" },
      { token: "number", foreground: "9a4a00" },
      { token: "keyword", foreground: "0052cc", fontStyle: "bold" },
    ],
    colors: {
      "editor.background": palette.light.background,
      "editor.foreground": palette.light.foreground,
      "editor.lineHighlightBackground": "#00000008",
      "editorLineNumber.foreground": palette.light.muted,
      "editorLineNumber.activeForeground": palette.light.foreground,
      "editorIndentGuide.background1": palette.light.border,
      "editor.selectionBackground": "#dae2ff",
      "editorWidget.background": palette.light.background,
      "editorWidget.border": palette.light.border,
    },
  });

  monaco.editor.defineTheme(MONACO_DARK_THEME, {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "comment", foreground: palette.dark.muted, fontStyle: "italic" },
      { token: "type.identifier", foreground: "6ea8ff", fontStyle: "bold" },
      { token: "variable", foreground: "8fc0ff" },
      { token: "string", foreground: "7ee787" },
      { token: "number", foreground: "ffab70" },
      { token: "keyword", foreground: "6ea8ff", fontStyle: "bold" },
    ],
    colors: {
      "editor.background": palette.dark.background,
      "editor.foreground": palette.dark.foreground,
      "editor.lineHighlightBackground": "#ffffff0a",
      "editorLineNumber.foreground": palette.dark.muted,
      "editorLineNumber.activeForeground": palette.dark.foreground,
      "editorIndentGuide.background1": palette.dark.border,
      "editor.selectionBackground": "#2467d244",
      "editorWidget.background": palette.dark.background,
      "editorWidget.border": palette.dark.border,
    },
  });
}

/** TypeScript defaults for the Action editor (strict-ish, no DOM leaks). */
function registerTypeScriptDefaults(monaco: MonacoApi) {
  const { typescript } = monaco.languages;
  if (!typescript) return;
  typescript.typescriptDefaults.setCompilerOptions({
    target: typescript.ScriptTarget.ES2020,
    module: typescript.ModuleKind.ESNext,
    moduleResolution: typescript.ModuleResolutionKind.NodeJs,
    allowNonTsExtensions: true,
    strict: true,
    noEmit: true,
    esModuleInterop: true,
    skipLibCheck: true,
  });
  // Actions run in a sandbox: template diagnostics only, never semantic ones
  // (the sandbox's globals are not in these libs).
  typescript.typescriptDefaults.setDiagnosticsOptions({
    noSemanticValidation: true,
    noSyntaxValidation: false,
    noSuggestionDiagnostics: true,
  });
  typescript.javascriptDefaults.setDiagnosticsOptions({
    noSemanticValidation: true,
    noSyntaxValidation: false,
  });
}

/**
 * Load Monaco (once) and register languages, themes and compiler options
 * (once). Safe to call from every editor mount.
 *
 * The `loader` argument lets a test (or a Vite alias) inject its own Monaco,
 * so the wiring can be exercised without the real worker graph.
 */
export async function ensureMonacoConfigured(
  loader: () => Promise<MonacoApi> = defaultMonacoLoader,
): Promise<MonacoApi> {
  if (!monacoPromise) monacoPromise = loader();
  const monaco = await monacoPromise;

  if (!configured) {
    configured = true;
    registerToml(monaco);
    registerThemes(monaco);
    registerTypeScriptDefaults(monaco);
  }
  return monaco;
}

/**
 * Re-define the themes after `useTheme()` changed mode: `defineTheme` does not
 * re-read CSS variables by itself.
 */
export async function refreshMonacoTheme(monaco?: MonacoApi): Promise<void> {
  const api = monaco ?? (await ensureMonacoConfigured());
  registerThemes(api);
}

/** The theme id matching the panel's resolved theme. */
export function monacoThemeFor(resolved: "light" | "dark"): string {
  return resolved === "dark" ? MONACO_DARK_THEME : MONACO_LIGHT_THEME;
}

/** The Monaco language of a config file name (`.toml`, `Dockerfile`, …). */
export function languageForFile(file: string): EditorLanguage {
  const name = file.split("/").pop() ?? file;
  if (/dockerfile/i.test(name)) return "dockerfile";
  if (/\.ya?ml$/i.test(name) || /compose/i.test(name)) return "yaml";
  if (/\.toml$/i.test(name)) return "toml";
  if (/\.json$/i.test(name)) return "json";
  if (/\.(ts|tsx|mts)$/i.test(name)) return "typescript";
  return "plaintext";
}

/**
 * Install `self.MonacoEnvironment.getWorker` once so Monaco's language
 * services (TypeScript / JSON / CSS / HTML) can load their workers instead of
 * failing in `FileAccess.asBrowserUri(undefined)` with
 * `Cannot read properties of undefined (reading 'toUrl')`.
 *
 * The `?worker` imports emit separate lazy chunks; nothing here is fetched
 * until Monaco actually asks for a worker. This module is itself imported
 * lazily by the editor components, so none of it reaches first paint.
 */
export function configureWorkers() {
  if (typeof self === "undefined") return;
  const scope = self as unknown as {
    MonacoEnvironment?: { getWorker: (moduleId: string, label: string) => Worker };
  };
  if (scope.MonacoEnvironment?.getWorker) return;
  scope.MonacoEnvironment = {
    getWorker(_moduleId: string, label: string): Worker {
      switch (label) {
        case "json":
          return new JsonWorker();
        case "typescript":
        case "javascript":
          return new TsWorker();
        case "css":
        case "scss":
        case "less":
          return new CssWorker();
        case "html":
        case "handlebars":
        case "razor":
          return new HtmlWorker();
        default:
          return new EditorWorker();
      }
    },
  };
}

/**
 * Load Monaco lazily with workers configured first. Shared by every editor
 * component; Vite keeps Monaco in its own chunk and out of `modulepreload`.
 */
export async function loadMonaco() {
  configureWorkers();
  return await import("monaco-editor");
}

/**
 * The default loader for `ensureMonacoConfigured`: same lazy import + workers.
 */
async function defaultMonacoLoader(): Promise<MonacoApi> {
  const monaco = await loadMonaco();
  return { editor: monaco.editor, languages: monaco.languages };
}

let modelSequence = 0;

/**
 * Module-level model sequence, shared by all StackCodeEditor instances.
 * A counter declared inside `<script setup>` would be per-instance and hand
 * every editor `#1`, so Monaco's global model registry would still reject the
 * second model with `Cannot add model because it already exists`.
 */
export function nextModelSequence(): number {
  return ++modelSequence;
}

/** Whether the languages / themes are already registered (for tests). */
export function isMonacoConfigured(): boolean {
  return configured;
}

/** Reset the module state (tests only). */
export function resetMonacoForTests(): void {
  monacoPromise = undefined;
  configured = false;
}
