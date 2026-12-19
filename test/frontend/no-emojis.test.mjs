// Guards the UI against reintroduced emoji glyphs.
//
// Every icon in the panel is a real Lucide SVG component: an emoji renders
// differently on every platform (and not at all in some terminal fonts), so a
// single stray glyph breaks the icon language. This test walks the UI source
// and fails on any emoji / dingbat / misc-symbol codepoint in a `.vue` or
// `.ts` file.
//
// `web/src/api/komodo-client/` is excluded: it is the vendored generated
// client, and its comments are upstream's, not ours.

import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const UI_ROOT = join(process.cwd(), "web", "src");
const EXCLUDED_DIRS = new Set([join("api", "komodo-client")]);
const SCANNED_EXTENSIONS = [".vue", ".ts"];

/**
 * Emoji, dingbats and the misc-symbols block where the old UI glyphs lived
 * (the close mark U+2715, the gear U+2699, the folder U+1F4C1). The variation
 * selector (U+FE0F) is included because it only ever follows an emoji base.
 *
 * Explicit codepoint bounds instead of one regex range: the bounds stay
 * readable, and a typo cannot widen the check into plain punctuation.
 */
const RANGES = [
  [0x1f300, 0x1faff], // pictographs, emoticons, transport, symbols
  [0x2600, 0x27bf], // misc symbols + dingbats
  [0x2300, 0x23ff], // misc technical
  [0x2b00, 0x2bff], // misc symbols and arrows
  [0xfe0f, 0xfe0f], // emoji variation selector
];

function isEmoji(char) {
  const cp = char.codePointAt(0);
  return RANGES.some(([low, high]) => cp >= low && cp <= high);
}

/** Every `.vue` / `.ts` file under `web/src`, minus the vendored client. */
function uiSourceFiles(dir = UI_ROOT, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const rel = relative(UI_ROOT, full);

    if (statSync(full).isDirectory()) {
      const excluded = [...EXCLUDED_DIRS].some(
        (skip) => rel === skip || rel.startsWith(skip + sep),
      );
      if (!excluded) uiSourceFiles(full, out);
      continue;
    }

    if (SCANNED_EXTENSIONS.some((ext) => entry.endsWith(ext))) out.push(full);
  }
  return out;
}

test("web/src contains zero emoji glyphs", () => {
  const files = uiSourceFiles();
  assert.ok(files.length > 100, `expected many UI files, found ${files.length}`);

  const offenders = [];
  for (const file of files) {
    const lines = readFileSync(file, "utf8").split(/\r?\n/);
    lines.forEach((line, index) => {
      const found = [...line].filter(isEmoji);
      if (found.length) {
        offenders.push(
          `${relative(UI_ROOT, file)}:${index + 1}: ${found.join("")}`,
        );
      }
    });
  }

  assert.deepEqual(
    offenders,
    [],
    `emoji glyphs must be Lucide icons instead:\n${offenders.join("\n")}`,
  );
});

test("resource bundles declare their icon as a component", () => {
  const files = uiSourceFiles();
  const offenders = [];

  for (const file of files) {
    if (!file.endsWith("index.ts")) continue;
    const source = readFileSync(file, "utf8");
    // `Icon: "..."` is the old glyph-string form; a component reference has a
    // bare identifier (`Icon: Hammer`).
    const glyphIcon = /Icon:\s*["'`]/;
    if (glyphIcon.test(source)) {
      offenders.push(relative(UI_ROOT, file));
    }
  }

  assert.deepEqual(
    offenders,
    [],
    `resource Icon entries must be components, not strings: ${offenders.join(", ")}`,
  );
});

test("the page title is the rebranded Komodo Panel", () => {
  const html = readFileSync(join(process.cwd(), "web", "index.html"), "utf8");
  assert.match(html, /<title>Komodo Panel<\/title>/);
  assert.doesNotMatch(html, /<title>AzureKiln Komodo Panel<\/title>/);
});
