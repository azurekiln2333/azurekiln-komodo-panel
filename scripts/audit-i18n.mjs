#!/usr/bin/env node
/**
 * i18n parity audit — enforces tri-lingual completeness.
 *
 * Checks:
 *   1. key sets of zh-CN.ts, zh-TW.ts and en.ts are 100% identical
 *   2. no locale contains an empty / whitespace-only string value
 *   3. every static `t('key')` / `t("key")` / `tf('key', fallback)` /
 *      `translate('key')` reference in web/src/**\/*.{ts,vue} resolves in all
 *      three locales — keys may hold spaces, punctuation or escaped quotes
 *   4. every placeholder (`{name}`) a key uses exists in all three locales,
 *      so a translation can never drop an interpolation token
 *
 * The `tf(key, fallback)` helper in `web/src/lib/i18n-fallback.ts` renders its
 * inline fallback while a key is missing; auditing it means a fallback can
 * never outlive the wave that was supposed to translate it.
 *
 * Usage:
 *   node scripts/audit-i18n.mjs [--allow-partial] [--json]
 *
 * Exit codes: 0 = pass, 1 = parity/empties/missing keys, 2 = missing input.
 *
 * Zero third-party dependencies, Node >= 22.
 */

import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(HERE, "..");

const I18N_DIR = path.join(REPO_ROOT, "web", "src", "i18n");
const LOCALES_DIR = path.join(I18N_DIR, "locales");
const WEB_SRC = path.join(REPO_ROOT, "web", "src");

export const LOCALES = Object.freeze(["zh-CN", "zh-TW", "en"]);
const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".vue"]);
const SKIP_DIRS = new Set(["node_modules", "dist", ".git", ".vite", "coverage"]);

/**
 * Complete list of static `t(...)` / `tf(...)` call sites.
 *
 * `tf` (from `@/lib/i18n-fallback`) is the transitional translator: the key
 * plus an inline English fallback. Both resolve against the same dictionaries,
 * so both must be audited, or a `tf(...)` key can silently rot into a raw key
 * rendered in the UI.
 *
 * The key literal may contain spaces, punctuation and backslash-escaped
 * quotes (`t('… Periphery \'private_key\' …')`), so the pattern captures the
 * whole escaped literal and decodes it before comparing it with the locale
 * keys (which hold the decoded text).
 */
const T_CALL =
  /(^|[^\w$.])(t|tf|translate)\(\s*(['"])((?:\\.|(?!\3)[^\\])*)\3/g;

/** Decode the JS escape sequences a key literal may carry. */
export function decodeKeyLiteral(raw) {
  return raw.replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|.)/g, (_, escape) => {
    if (escape === "n") return "\n";
    if (escape === "t") return "\t";
    if (escape === "r") return "\r";
    if (escape === "b") return "\b";
    if (escape === "f") return "\f";
    if (escape === "v") return "\v";
    if (escape === "0") return "\0";
    if (escape.startsWith("u{")) return String.fromCodePoint(parseInt(escape.slice(2, -1), 16));
    if (escape.startsWith("u") && escape.length === 5) {
      return String.fromCharCode(parseInt(escape.slice(1), 16));
    }
    if (escape.startsWith("x") && escape.length === 3) {
      return String.fromCharCode(parseInt(escape.slice(1), 16));
    }
    return escape;
  });
}

// ---------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------

/**
 * Strip comments while preserving string literals so that `t("...")` keys and
 * object keys are not mangled.
 */
export function stripComments(source) {
  let out = "";
  let i = 0;
  const n = source.length;
  while (i < n) {
    const char = source[i];
    const next = source[i + 1];

    if (char === "/" && next === "/") {
      while (i < n && source[i] !== "\n") i += 1;
      continue;
    }
    if (char === "/" && next === "*") {
      i += 2;
      while (i < n && !(source[i] === "*" && source[i + 1] === "/")) i += 1;
      i += 2;
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      const quote = char;
      out += char;
      i += 1;
      while (i < n) {
        const current = source[i];
        if (current === "\\") {
          out += source.slice(i, i + 2);
          i += 2;
          continue;
        }
        out += current;
        i += 1;
        if (current === quote) break;
      }
      continue;
    }
    out += char;
    i += 1;
  }
  return out;
}

/**
 * Flatten a TS object literal into dotted keys.
 * Supports nested objects, quoted keys and `key: "value"` / `key: \`value\``.
 * Returns Map<dottedKey, { value, line }>.
 */
export function parseLocaleObject(source) {
  const result = new Map();
  const text = stripComments(source);

  // Find the exported object literal.
  const start = Math.max(
    text.indexOf("export default"),
    text.indexOf("export const messages"),
    text.indexOf("export const"),
  );
  const open = text.indexOf("{", start === -1 ? 0 : start);
  if (open === -1) return result;

  const lineOf = (index) => text.slice(0, index).split("\n").length;

  // Depth-aware recursive scan.
  const walk = (from, prefix, depth) => {
    let i = from;
    while (i < text.length) {
      const char = text[i];
      if (char === "{") {
        const nextDepth = depth + 1;
        i = walk(i + 1, prefix, nextDepth);
        continue;
      }
      if (char === "}") return i + 1;

      // Try to read `key:`
      if (char === '"' || char === "'" || /[A-Za-z_$]/.test(char)) {
        // Read a quoted key honouring backslash escapes, or a bare identifier.
        let key = null;
        let cursor = -1;
        if (char === '"' || char === "'") {
          let k = "";
          let c = i + 1;
          while (c < text.length) {
            if (text[c] === "\\") {
              k += text.slice(c, c + 2);
              c += 2;
              continue;
            }
            if (text[c] === char) break;
            k += text[c];
            c += 1;
          }
          if (text[c] === char) {
            const rest = /^\s*:\s*/.exec(text.slice(c + 1));
            if (rest) {
              // The key holds the decoded text, exactly like `t("…")` does at
              // runtime, so escaped quotes match a call site's decoded literal.
              key = decodeKeyLiteral(k);
              cursor = c + 1 + rest[0].length;
            }
          }
        } else {
          const ident = /^[A-Za-z_$][\w$]*\s*:\s*/.exec(text.slice(i));
          if (ident) {
            key = ident[0].replace(/\s*:\s*$/, "");
            cursor = i + ident[0].length;
          }
        }
        if (key !== null) {
          const dotted = prefix ? `${prefix}.${key}` : key;
          const valueChar = text[cursor];

          if (valueChar === "{") {
            i = walk(cursor + 1, dotted, depth + 1);
            continue;
          }
          if (valueChar === '"' || valueChar === "'" || valueChar === "`") {
            const quote = valueChar;
            let value = "";
            let c = cursor + 1;
            while (c < text.length) {
              if (text[c] === "\\") {
                value += text.slice(c, c + 2);
                c += 2;
                continue;
              }
              if (text[c] === quote) break;
              value += text[c];
              c += 1;
            }
            result.set(dotted, { value: decodeKeyLiteral(value), line: lineOf(i) });
            i = c + 1;
            continue;
          }
          // Non-literal value (function/expression): record as present.
          result.set(dotted, { value: null, line: lineOf(i) });
          i = cursor;
          continue;
        }
      }
      i += 1;
    }
    return i;
  };

  walk(open + 1, "", 0);
  return result;
}

/**
 * Collect static translation references from source text.
 *
 * Returns a Map<key, { calls: Set<"t"|"tf"|"translate">, literals: Set<string> }>
 * where `literals` holds the raw (escaped) literal for diagnostics.
 */
export function collectReferencesFromSource(source) {
  const references = new Map();
  const text = stripComments(source);
  for (const match of text.matchAll(T_CALL)) {
    const call = match[2];
    const raw = match[4];
    // Dynamic key (`t(`a.b.${x}`)`): unverifiable statically, skip it.
    if (!raw || /[${}]/.test(raw)) continue;
    const key = decodeKeyLiteral(raw);
    if (!references.has(key)) {
      references.set(key, { calls: new Set(), literals: new Set() });
    }
    const entry = references.get(key);
    entry.calls.add(call);
    entry.literals.add(raw);
  }
  return references;
}

/** Backwards compatible helper: just the key set. */
export function collectKeysFromSource(source) {
  return new Set(collectReferencesFromSource(source).keys());
}

// ---------------------------------------------------------------------------
// Filesystem (targeted: web/src only)
// ---------------------------------------------------------------------------

export async function collectSourceFiles(root) {
  const files = [];
  const stack = [root];
  while (stack.length) {
    const dir = stack.pop();
    let entries;
    try {
      entries = await fsp.readdir(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(entry.name) || entry.name.startsWith(".")) continue;
        stack.push(full);
      } else if (entry.isFile() && SOURCE_EXTENSIONS.has(path.extname(entry.name))) {
        files.push(full);
      }
    }
  }
  return files;
}

async function readIfExists(file) {
  try {
    return await fsp.readFile(file, "utf8");
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------

function padEnd(value, width) {
  const text = String(value);
  return text.length >= width ? text : text + " ".repeat(width - text.length);
}

function padStart(value, width) {
  const text = String(value);
  return text.length >= width ? text : " ".repeat(width - text.length) + text;
}

function printReport(report) {
  const {
    localeRows,
    unionSize,
    parity,
    emptyEntries,
    sourceKeys,
    missingRefs,
    placeholderMismatches,
    notes,
  } = report;
  const line = "─".repeat(64);

  process.stdout.write("\nAzureKiln Komodo Panel — i18n parity audit\n");
  process.stdout.write(`${line}\n`);
  process.stdout.write(`${padEnd("Locale", 22)}${padStart("Keys", 8)}${padStart("Empty", 8)}${padStart("Missing vs union", 18)}\n`);
  process.stdout.write(`${line}\n`);
  for (const row of localeRows) {
    process.stdout.write(
      `${padEnd(row.locale, 22)}${padStart(row.keys, 8)}${padStart(row.empty, 8)}${padStart(row.missingVsUnion, 18)}\n`,
    );
  }
  process.stdout.write(`${line}\n`);
  process.stdout.write(`${padEnd("Union of all locales", 22)}${padStart(unionSize, 8)}\n`);
  process.stdout.write(`${padEnd("t()/tf() references found", 22)}${padStart(sourceKeys, 8)}\n`);
  process.stdout.write(`${line}\n`);

  for (const note of notes) process.stdout.write(`• ${note}\n`);

  if (
    parity &&
    emptyEntries.length === 0 &&
    missingRefs.length === 0 &&
    placeholderMismatches.length === 0
  ) {
    process.stdout.write(
      "\n✓ All three locales are in parity with zero empty strings, zero missing keys and matching placeholders.\n\n",
    );
    return;
  }

  if (!parity) {
    process.stdout.write("\n✗ Locale key sets differ:\n");
    for (const row of localeRows) {
      if (row.missingVsUnion === 0) continue;
      process.stdout.write(`\n  ${row.locale} is missing ${row.missingVsUnion} key(s):\n`);
      for (const key of row.missingKeys) process.stdout.write(`    - ${key}\n`);
      if (row.extraKeys.length) {
        process.stdout.write(`  ${row.locale} has ${row.extraKeys.length} key(s) absent elsewhere:\n`);
        for (const key of row.extraKeys) process.stdout.write(`    + ${key}\n`);
      }
    }
  }

  if (emptyEntries.length) {
    process.stdout.write(`\n✗ Empty translations (${emptyEntries.length}):\n`);
    for (const entry of emptyEntries) process.stdout.write(`    - ${entry.locale}:${entry.line} ${entry.key}\n`);
  }

  if (missingRefs.length) {
    process.stdout.write(`\n✗ t()/tf() references missing from a locale (${missingRefs.length}):\n`);
    for (const entry of missingRefs) {
      process.stdout.write(
        `    - [${entry.calls.join("/")}] ${entry.key}  (used in ${entry.file}) -> missing: ${entry.missing.join(", ")}\n`,
      );
    }
  }

  if (placeholderMismatches.length) {
    process.stdout.write(`\n✗ Placeholder mismatches (${placeholderMismatches.length}):\n`);
    for (const entry of placeholderMismatches) {
      process.stdout.write(
        `    - ${entry.key}: ${entry.locale} is missing {${entry.placeholders.join("}, {")}}\n`,
      );
    }
  }
  process.stdout.write("\n");
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

export async function runAudit({ allowPartial = false, log = () => {} } = {}) {
  const notes = [];

  const localeMaps = new Map();
  for (const locale of LOCALES) {
    const file = path.join(LOCALES_DIR, `${locale}.ts`);
    const source = await readIfExists(file);
    if (!source) {
      return {
        code: 2,
        report: null,
        fatal:
          `Missing locale file: ${path.relative(REPO_ROOT, file)}\n` +
          "The i18n audit needs web/src/i18n/locales/{zh-CN,zh-TW,en}.ts.\n" +
          "Merge the i18n wave (wave/pi4) into this worktree before auditing.",
      };
    }
    localeMaps.set(locale, parseLocaleObject(source));
  }

  const union = new Set();
  for (const map of localeMaps.values()) for (const key of map.keys()) union.add(key);

  const localeRows = [];
  let parity = true;
  const emptyEntries = [];

  for (const locale of LOCALES) {
    const map = localeMaps.get(locale);
    const missingKeys = [...union].filter((key) => !map.has(key));
    const extraKeys = [...map.keys()].filter((key) => !union.has(key)); // always empty by construction
    if (missingKeys.length) parity = false;
    let empty = 0;
    for (const [key, entry] of map) {
      if (entry.value !== null && entry.value.trim() === "") {
        empty += 1;
        emptyEntries.push({ locale, key, line: entry.line });
      }
    }
    localeRows.push({ locale, keys: map.size, empty, missingVsUnion: missingKeys.length, missingKeys, extraKeys });
  }

  if (localeMaps.get("zh-CN").size !== localeMaps.get("en").size ||
      localeMaps.get("zh-CN").size !== localeMaps.get("zh-TW").size) {
    parity = false;
  }

  // Source references: both `t(...)` and `tf(...)` (the inline-fallback helper
  // in web/src/lib/i18n-fallback.ts) must resolve in every locale.
  const files = await collectSourceFiles(WEB_SRC);
  const sourceKeys = new Map(); // key -> { files:Set, calls:Set }
  for (const file of files) {
    const text = await readIfExists(file);
    if (!text) continue;
    const rel = path.relative(REPO_ROOT, file).replace(/\\/g, "/");
    for (const [key, reference] of collectReferencesFromSource(text)) {
      if (!sourceKeys.has(key)) {
        sourceKeys.set(key, { files: new Set(), calls: new Set() });
      }
      const entry = sourceKeys.get(key);
      entry.files.add(rel);
      for (const call of reference.calls) entry.calls.add(call);
    }
  }
  log(
    `scanned ${files.length} frontend source file(s), ${sourceKeys.size} distinct t()/tf() key(s)`,
  );

  const missingRefs = [];
  for (const [key, entry] of sourceKeys) {
    const missing = LOCALES.filter((locale) => !localeMaps.get(locale).has(key));
    if (missing.length) {
      missingRefs.push({
        key,
        missing,
        file: [...entry.files].sort()[0],
        calls: [...entry.calls].sort(),
      });
    }
  }

  // Placeholder parity: every `{token}` a zh-CN entry interpolates must exist
  // in the zh-TW / en entry too, otherwise a language switch silently drops a
  // value out of the sentence.
  const placeholderMismatches = [];
  const placeholdersOf = (value) => {
    const tokens = new Set();
    for (const match of String(value ?? "").matchAll(/\{(\w+)\}/g)) {
      tokens.add(match[1]);
    }
    return tokens;
  };
  for (const [key, entry] of localeMaps.get("zh-CN")) {
    if (entry.value === null) continue;
    const expected = placeholdersOf(entry.value);
    if (expected.size === 0) continue;
    for (const locale of LOCALES) {
      if (locale === "zh-CN") continue;
      const other = localeMaps.get(locale).get(key);
      if (!other || other.value === null) continue;
      const actual = placeholdersOf(other.value);
      const missing = [...expected].filter((token) => !actual.has(token));
      if (missing.length) {
        placeholderMismatches.push({ key, locale, placeholders: missing.sort() });
      }
    }
  }

  if (files.length === 0) notes.push("no frontend sources under web/src — only locale parity was checked");
  if (union.size === 0) notes.push("no keys parsed from the locale files — check their export shape");

  const report = {
    localeRows,
    unionSize: union.size,
    parity,
    emptyEntries,
    sourceKeys: sourceKeys.size,
    missingRefs,
    placeholderMismatches,
    notes,
  };

  const pass =
    parity &&
    emptyEntries.length === 0 &&
    missingRefs.length === 0 &&
    placeholderMismatches.length === 0 &&
    union.size > 0;
  if (!pass && allowPartial) {
    notes.push("--allow-partial: reporting problems without failing");
    return { code: 0, report, fatal: null };
  }
  return { code: pass ? 0 : 1, report, fatal: null };
}

const isDirectExecution =
  typeof process.argv[1] === "string" &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectExecution) {
  const argv = new Set(process.argv.slice(2));
  const json = argv.has("--json");
  const allowPartial = argv.has("--allow-partial");

  const { code, report, fatal } = await runAudit({
    allowPartial,
    log: (message) => {
      if (!json) process.stderr.write(`${message}\n`);
    },
  });

  if (fatal) {
    process.stderr.write(`\n✗ ${fatal}\n\n`);
    process.exit(code);
  }
  if (json) {
    process.stdout.write(`${JSON.stringify({
      unionSize: report.unionSize,
      parity: report.parity,
      localeRows: report.localeRows.map(({ locale, keys, empty, missingVsUnion }) => ({ locale, keys, empty, missingVsUnion })),
      empty: report.emptyEntries,
      missingRefs: report.missingRefs,
      placeholderMismatches: report.placeholderMismatches,
      notes: report.notes,
    }, null, 2)}\n`);
  } else {
    printReport(report);
  }
  process.exit(code);
}
