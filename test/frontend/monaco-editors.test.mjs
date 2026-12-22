// Guards against editor-loading regressions:
//  1. Missing `MonacoEnvironment.getWorker` -> TypeScript / JSON language
//     services fail with `Cannot read properties of undefined (reading 'toUrl')`.
//  2. Per-instance model counter in StackCodeEditor's `<script setup>`: every
//     instance would get `#1`, so Monaco's global model registry would reject
//     the second model with `Cannot add model because it already exists` and
//     that editor would fall back to a plain textarea. The counter must live at
//     module scope in `web/src/monaco.ts` and be shared by all instances.
//
// Explicit file list, no directory walking.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const read = (rel) => readFileSync(join(ROOT, rel), "utf8");

const monaco = read("web/src/monaco.ts");
const codeEditor = read("web/src/ui/CodeEditor.vue");
const stackEditor = read("web/src/resources/stack/config/StackCodeEditor.vue");
const diffEditor = read("web/src/ui/DiffEditor.vue");
const viteConfig = read("vite.config.ts");

/** Return the source before `<script setup>` (the module-level scope). */
function beforeSetup(src) {
  const idx = src.indexOf("<script setup");
  return idx === -1 ? src : src.slice(0, idx);
}

/** Return only the `<script setup>` block. */
function setupBlock(src) {
  const match = src.match(/<script setup[^>]*>([\s\S]*?)<\/script>/);
  return match ? match[1] : "";
}

test("monaco workers are wired via Vite ?worker imports and MonacoEnvironment", () => {
  for (const worker of [
    "editor/editor.worker?worker",
    "language/json/json.worker?worker",
    "language/typescript/ts.worker?worker",
    "language/css/css.worker?worker",
    "language/html/html.worker?worker",
  ]) {
    assert.ok(monaco.includes(worker), `monaco.ts must import ${worker}`);
  }
  assert.match(monaco, /MonacoEnvironment\s*=/);
  assert.match(monaco, /getWorker\s*\(/);
  assert.match(monaco, /export async function loadMonaco\(\)/);
  assert.match(monaco, /configureWorkers\(\);\s*return await import\("monaco-editor"\)/);
  // Vite's manualChunks must not pull Monaco into the entry modulepreload.
  assert.match(viteConfig, /Do NOT add a `node_modules\/monaco-editor` rule/);
});

test("every Monaco editor uses loadMonaco() and logs errors without editor content", () => {
  for (const [name, src] of [
    ["CodeEditor.vue", codeEditor],
    ["StackCodeEditor.vue", stackEditor],
    ["DiffEditor.vue", diffEditor],
  ]) {
    assert.ok(src.includes("loadMonaco()"), `${name} must load Monaco via loadMonaco()`);
    assert.match(
      src,
      /catch \(error\)\s*\{\s*console\.error\(error\);\s*failed\.value = true;/,
      `${name} must log only the error object`,
    );
  }
});

test("model sequence counter is module-level, never inside a <script setup> block", () => {
  // This catches the exact bug where `let instanceSequence = 0` is declared in
  // StackCodeEditor's <script setup>: each component instance would own its own
  // counter and emit `#1`, so URIs collide across instances.
  assert.match(monaco, /^let modelSequence = 0;/m);
  assert.match(monaco, /export function nextModelSequence\(\): number \{\s*return \+\+modelSequence;\s*\}/);
  assert.ok(
    stackEditor.includes("nextModelSequence()"),
    "StackCodeEditor must use the module-level nextModelSequence()",
  );
  const setup = setupBlock(stackEditor);
  assert.ok(
    !/\b(let|var|const)\s+\w*(sequence|counter|seq)\w*\s*=/.test(setup),
    "no model sequence counter may be declared inside <script setup>",
  );
  assert.ok(
    !/inmemory:\/\/stack\/\$\{modelPath\.value\}`/.test(stackEditor),
    "the fixed inmemory://stack/${modelPath.value} URI must be gone",
  );
  assert.match(stackEditor, /inmemory:\/\/stack\/\$\{modelPath\.value\}#\$\{nextModelSequence\(\)\}/);
  assert.match(stackEditor, /modelUri\(api\)/);
  // `v-if="loaded"` on the host div deadlocks: the ref only exists after
  // `loaded` flips, but `mountEditor` bails out while the ref is null. The
  // host must be mounted unconditionally.
  assert.match(stackEditor, /<div ref="host" class="ak-editor-host"/);
  assert.ok(!/<div v-if="loaded" ref="host"/.test(stackEditor));
  // The counter must not be in beforeSetup either (only in monaco.ts).
  assert.ok(!/\b(let|var)\s+\w*(sequence|counter|seq)\w*\s*=/.test(beforeSetup(stackEditor)));
  // The extension must still be preserved for Monaco language mapping.
  assert.match(read("web/src/resources/stack/config/StackCodeEditor.vue"), /const modelPath = computed/);
});
