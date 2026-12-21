// Guards the "webui owns the CSS" contract.
//
// The panel used to ship its own base / shell / dialogs / console / transitions
// stylesheets. Those now live in `@azurekiln/webui` (v0.2.0) and are imported
// from `web/src/main.ts` before the local entrypoint, which keeps only a thin
// `--*` -> `--ak-*` token alias bridge.
//
// Re-adding a local copy of any of those sheets silently forks the design
// system: half the console follows upstream, half follows the stale copy. These
// assertions fail loudly instead.

import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const UI_ROOT = join(ROOT, "web", "src");

/** The local sheets that `@azurekiln/webui` replaced. */
const RETIRED_SHEETS = [
  "base.css",
  "shell.css",
  "dialogs.css",
  "console.css",
  "transitions.css",
];

/** Webui layers that must be loaded before the local stylesheet entrypoint. */
const WEBUI_LAYERS = [
  "@azurekiln/webui/layered.css",
  "@azurekiln/webui/console.layered.css",
  "@azurekiln/webui/icons.layered.css",
];

const LOCAL_ENTRY = "@/styles/index.css";

/** Hardcoded hex colours: `#abc`, `#aabbcc`, `#aabbccdd`. */
const HEX_COLOUR = /#[0-9a-fA-F]{3,8}\b/;

function read(relativePath) {
  return readFileSync(join(ROOT, relativePath), "utf8");
}

/**
 * Index of the first import statement whose specifier is exactly `specifier`.
 * `-1` when the module never imports it.
 */
function importIndex(source, specifier) {
  const escaped = specifier.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = source.match(
    new RegExp(`^\\s*import\\s+(?:[^;]*?\\s+from\\s+)?["']${escaped}["']`, "m"),
  );
  return match ? match.index : -1;
}

/** Every `.vue` file under `web/src`, recursively. */
function vueFiles(dir = UI_ROOT, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      vueFiles(full, out);
    } else if (entry.endsWith(".vue")) {
      out.push(full);
    }
  }
  return out;
}

/** The bodies of every `<style>` block in a single file component. */
function styleBlocks(source) {
  return [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map(
    (match) => match[1],
  );
}

test("main.ts loads every webui layer before the local stylesheets", () => {
  const source = read(join("web", "src", "main.ts"));
  const entryIndex = importIndex(source, LOCAL_ENTRY);

  assert.notEqual(entryIndex, -1, `main.ts must import ${LOCAL_ENTRY}`);

  const early = [];
  for (const layer of WEBUI_LAYERS) {
    const index = importIndex(source, layer);
    assert.notEqual(index, -1, `main.ts must import ${layer}`);
    if (index > entryIndex) early.push(layer);
  }

  assert.deepEqual(
    early,
    [],
    `these layers are imported after ${LOCAL_ENTRY} and would lose the cascade: ${early.join(", ")}`,
  );

  // Declaration order also has to match: layered -> console -> icons, so the
  // console overrides and the icon sheet land in the intended sequence.
  const order = WEBUI_LAYERS.map((layer) => importIndex(source, layer));
  assert.deepEqual(
    order,
    [...order].sort((a, b) => a - b),
    "webui layers must be imported in the declared order",
  );
});

test("the local stylesheet entrypoint does not re-import retired sheets", () => {
  const source = read(join("web", "src", "styles", "index.css"));

  const reappeared = RETIRED_SHEETS.filter((sheet) =>
    new RegExp(`@import[^;]*["'][^"']*${sheet.replace(".", "\\.")}["']`).test(
      source,
    ),
  );

  assert.deepEqual(
    reappeared,
    [],
    `@azurekiln/webui owns these sheets now, drop the local @import: ${reappeared.join(", ")}`,
  );

  assert.match(
    source,
    /@import\s+["']\.\/tokens\.css["']/,
    "index.css must keep importing the local token alias bridge",
  );
});

test("the token bridge is pure aliases with no hex colours", () => {
  const source = read(join("web", "src", "styles", "tokens.css"));
  assert.doesNotMatch(
    source,
    HEX_COLOUR,
    "tokens.css must alias --ak-* variables, not hardcode hex colours",
  );
});

test("package.json depends on @azurekiln/webui and dropped lucide-vue-next", () => {
  const pkg = JSON.parse(read("package.json"));
  const declared = {
    ...pkg.dependencies,
    ...pkg.devDependencies,
    ...pkg.peerDependencies,
    ...pkg.optionalDependencies,
  };

  assert.ok(
    declared["@azurekiln/webui"],
    "package.json must depend on @azurekiln/webui",
  );
  assert.equal(
    declared["lucide-vue-next"],
    undefined,
    "icons come from @azurekiln/webui/icons.layered.css, not lucide-vue-next",
  );
});

test("component <style> blocks use tokens, not hardcoded hex colours", () => {
  const files = vueFiles();
  assert.ok(files.length > 100, `expected many SFCs, found ${files.length}`);

  const offenders = [];
  for (const file of files) {
    styleBlocks(readFileSync(file, "utf8")).forEach((block, blockIndex) => {
      block.split(/\r?\n/).forEach((line, lineIndex) => {
        if (HEX_COLOUR.test(line)) {
          offenders.push(
            `${relative(UI_ROOT, file)} style#${blockIndex + 1}:${lineIndex + 1}: ${line.trim()}`,
          );
        }
      });
    });
  }

  assert.deepEqual(
    offenders,
    [],
    `use --* tokens from tokens.css instead of hex colours:\n${offenders.join("\n")}`,
  );
});
