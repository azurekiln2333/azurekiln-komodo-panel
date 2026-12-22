// Guards template classes against having no definition.
//
// `@azurekiln/webui` owns the global class vocabulary; each component adds
// its own scoped `<style>` classes. A class a template names that neither
// defines has no effect at all — typo, a retired sheet, or a renamed token.
// The old base.css `.icon` (16px) is the cautionary tale: once that sheet
// stopped being imported, every `<svg class="icon">` in the panel grew to the
// full width of its container.
//
// The scan resolves classes the way the browser does:
//   - global definitions: the stylesheets `main.ts` loads (`@azurekiln/webui/*`
//     plus `web/src/styles/*.css`, following `@import`), minus the retired
//     sheets whose local copies no longer exist;
//   - local definitions: the file's own `<style>` blocks;
//   - template usage: `class="..."`, `:class="..."` / `v-bind:class="..."`.
//     Inside a bound expression every string literal is read as a class
//     (`'is-danger'`, `'ak-badge': x`), and bare keys of an object shorthand
//     (`{ compact }`) are read as the class they are. A dynamic expression
//     (including shorthand) that names nothing is reported — the fix is a
//     literal, not the allowlist.
//
// Classes that exist only as script / test hooks are listed in ALLOWLIST with
// the reason. Do not add a real layout class here: define it where it is used.

import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

const ROOT = process.cwd();
const UI_ROOT = join(ROOT, "web", "src");

/** The layers `main.ts` imports before the local stylesheets. */
const WEBUI_LAYERS = [
  "azurekiln-webui.layered.css",
  "azurekiln-webui-console.layered.css",
  "azurekiln-webui-icons.layered.css",
];

/**
 * Template / script hooks: plain names whose class is never styled, read by
 * scripts and tests (`querySelector(".nav-toggle")`, `document.querySelector`).
 * Everything here must be a JS identifier or test selector, not a layout class.
 */
const ALLOWLIST = new Set([
  // Focus target for the mobile drawer close (`AppShell.focusNavToggle`).
  "nav-toggle",
]);

/** Every `.vue` file under `web/src`, recursively. */
function vueFiles(dir = UI_ROOT, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) vueFiles(full, out);
    else if (entry.endsWith(".vue")) out.push(full);
  }
  return out;
}

/** Class names defined in a stylesheet or `<style>` body. */
function definedClasses(css) {
  const out = new Set();
  const source = css.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const match of source.matchAll(/\.(-?[_a-zA-Z][_a-zA-Z0-9-]*)/g)) {
    out.add(match[1]);
  }
  return out;
}

/** Global classes from the sheets the app actually loads. */
function globalClasses() {
  const global = new Set();
  const dist = join(ROOT, "node_modules", "@azurekiln", "webui", "dist");
  for (const layer of WEBUI_LAYERS) {
    const file = join(dist, layer);
    if (!exists(file)) continue;
    for (const name of definedClasses(readFileSync(file, "utf8"))) global.add(name);
  }
  // Local entrypoint + its @imports (tokens.css).
  const entry = join(UI_ROOT, "styles", "index.css");
  const visit = (file) => {
    const source = readFileSync(file, "utf8");
    for (const name of definedClasses(source)) global.add(name);
    for (const match of source.matchAll(/@import\s+["']([^"']+)["']/g)) {
      if (match[1].startsWith(".")) visit(resolve(dirname(file), match[1]));
    }
  };
  visit(entry);
  return global;
}

function exists(file) {
  try {
    statSync(file);
    return true;
  } catch {
    return false;
  }
}

// Self-check: the retired `.icon` class is in no loaded stylesheet, so
// `<svg class="icon">` must be reported (the bug this test exists for).
test("the retired `.icon` class has no definition", () => {
  assert.equal(globalClasses().has("icon"), false);
  assert.deepEqual(classTokens("icon", false, "", new Set()), ["icon"]);
});

// Self-check: string literals inside a dynamic `:class` are read too, and a
// comparison operand (`=== 'host'`) is not mistaken for one.
test("string literals inside `:class` are read as class names", () => {
  const tokens = classTokens(
    "mode === 'host' ? 'is-open' : 'is-closed'",
    true,
    "const mode = ''",
    new Set(),
  );
  assert.ok(tokens.includes("is-open"));
  assert.ok(tokens.includes("is-closed"));
  assert.equal(tokens.includes("host"), false);
  assert.deepEqual(tokens.filter((token) => token.startsWith("<")), []);
});

/** Class names from a template element's class attribute value. */
function classTokens(value, bound, script, scope) {
  const out = [];
  const trimmed = value.trim();
  const push = (token) => {
    // A real class starts with a letter, `_` or `-`; `0`, `is-${…}` and
    // `{{ x }}` fragments are expression noise, not class names.
    if (/^-?[_a-zA-Z][_a-zA-Z0-9-]*$/.test(token)) out.push(token);
  };
  if (!bound) {
    for (const token of trimmed.split(/\s+/)) push(token);
    return out;
  }
  // Bound expression. A plain string literal is a class list; an array or
  // object literal contributes each string literal (the class it toggles).
  if (/^(['"`])[^'"`]*\1$/.test(trimmed)) {
    for (const token of trimmed.slice(1, -1).split(/\s+/)) push(token);
    return out;
  }
  // Drop balanced parenthesised groups first: `value('ignore_services')` and
  // `isActive(x)` contain string literals and identifiers that are arguments,
  // never class names.
  const literalsSource = stripGroups(trimmed);
  for (const match of literalsSource.matchAll(/(['"])((?:\\.|(?!\1).)*)\1/g)) {
    if (match[2].includes("${")) continue;
    // A literal on the right of a comparison is a VALUE being compared
    // (`size === 'sm'`, `tone === 'none'`), not a class.
    const before = literalsSource.slice(0, match.index).trimEnd();
    if (/(===|!==|==|!=|<|>)$/.test(before)) continue;
    for (const token of match[2].split(/\s+/)) push(token);
  }
  // Object-literal keys without a string literal: `{ compact }` or `{ 'is-x': y }`.
  // Scan at brace depth 1 so commas inside nested calls do not split a key.
  if (trimmed.startsWith("{")) {
    let depth = 0;
    let start = 1;
    for (let i = 1; i < trimmed.length; i += 1) {
      const ch = trimmed[i];
      if (ch === "{" || ch === "(" || ch === "[") depth += 1;
      else if (ch === "}" || ch === ")" || ch === "]") {
        if (depth === 0) {
          addObjectKey(trimmed.slice(start, i), out);
          break;
        }
        depth -= 1;
      } else if (ch === "," && depth === 0) {
        addObjectKey(trimmed.slice(start, i), out);
        start = i + 1;
      }
    }
  }
  // Whatever literal classes were read, the expression still resolves names
  // from the script (`{ 'is-active': isActive(x) }`, `tone ? a : b`). Every
  // such root identifier must be declared, or the class silently never
  // applies. `scope` holds the template-local bindings (`v-for`, slots).
  for (const name of dynamicIdentifiers(trimmed)) {
    if (scope.has(name) || declaredIn(script, name)) continue;
    out.push(`<undeclared ${name}>`);
  }
  return out;
}

/** Remove balanced `( … )` groups, innermost first. */
function stripGroups(expression) {
  let current = expression;
  for (let guard = 0; guard < 20; guard += 1) {
    const next = current.replace(/\([^()]*\)/g, " ");
    if (next === current) break;
    current = next;
  }
  return current;
}

/** A shorthand key (`{ compact }`) names the class; a computed key (`{ [x]: y }`) does not. */
function addObjectKey(pair, out) {
  const key = pair.split(":")[0]?.trim() ?? "";
  if (/^[_a-zA-Z][\w-]*$/.test(key)) out.push(key);
}

/** The names a template binds locally: `v-for`, `v-slot` / `#slot` props. */
function templateScope(body) {
  const names = new Set();
  const addList = (text) => {
    for (const token of text.matchAll(/[A-Za-z_$][\w$]*/g)) names.add(token[0]);
  };
  for (const match of body.matchAll(/v-for="([^"]*)"/g)) {
    const [alias = "", source = ""] = match[1].split(/\s+in\s+|\s+of\s+/);
    addList(alias);
    addList(source);
  }
  for (const match of body.matchAll(/(?:v-slot(?::[\w-]+)?|#[\w-]+)="\{([^}]*)\}"/g)) {
    for (const part of match[1].split(",")) addList(part.split(":")[0] ?? "");
  }
  return names;
}

/** The root identifiers a `:class` expression names, globals excluded. */
function dynamicIdentifiers(expression) {
  const GLOBALS = new Set([
    "true", "false", "null", "undefined", "this", "in", "of", "typeof",
  ]);
  // Drop TypeScript casts first: `(row as ServerRow).cpu` names `row`, not
  // `ServerRow`, and object keys (`{ a: b }`) are not bindings.
  const cleaned = expression
    .replace(/\bas\s+[A-Za-z_$][\w$<>[\]|. ]*/g, "")
    // String literals are class names / labels, already read above.
    .replace(/(['"`])(?:\\.|(?!\1).)*\1/g, " ")
    .replace(/(^|[{,])\s*[A-Za-z_$][\w$]*\s*:/g, "$1");
  const names = new Set();
  for (const match of cleaned.matchAll(/(^|[^\w$.])([A-Za-z_$][\w$]*)/g)) {
    const name = match[2];
    if (!GLOBALS.has(name)) names.add(name);
  }
  return [...names];
}

/** Whether the script declares `name` as a value, prop, import or function. */
function declaredIn(script, name) {
  const escaped = name.replace(/[$]/g, "\\$");
  const patterns = [
    new RegExp(`\\b(?:const|let|var)\\s+${escaped}\\b`),
    // Destructured binding: `const { connected, reconnect } = useWebsocket();`
    new RegExp(`\\b(?:const|let|var)\\s*\\{[^}]*\\b${escaped}\\b[^}]*\\}`),
    // Array destructuring: `const [page, setPage] = useState();`
    new RegExp(`\\b(?:const|let|var)\\s*\\[[^\\]]*\\b${escaped}\\b[^\\]]*\\]`),
    new RegExp(`\\bfunction\\s+${escaped}\\b`),
    new RegExp(`\\bimport\\s+[^;]*\\b${escaped}\\b`),
    new RegExp(`\\b${escaped}\\s*\\??\\s*:`),
  ];
  return patterns.some((pattern) => pattern.test(script));
}

/** The template of a single file component (script and style removed). */
function templateBody(source) {
  return source
    .replace(/<script\b[\s\S]*?<\/script>/g, "")
    .replace(/<style\b[\s\S]*?<\/style>/g, "");
}

/** Every class token a template names. */
function templateClasses(body, script) {
  const scope = templateScope(body);
  const out = [];
  const attribute = /(?:^|\s)(:?)(?:class|v-bind:class)="([^"]*)"/g;
  for (const match of body.matchAll(attribute)) {
    const bound = match[1] === ":";
    // Static string interpolation (`class="a {{ x }}"`) cannot be read whole;
    // read the literal parts.
    if (!bound && match[2].includes("{{")) {
      const literal = match[2].replace(/\{\{[^}]*\}\}/g, " ");
      for (const token of literal.split(/\s+/)) out.push(token);
      continue;
    }
    out.push(...classTokens(match[2], bound, script, scope));
  }
  return out;
}

/** Every undefined class used in a template, keyed by `file: class`. */
function undefinedClasses() {
  const global = globalClasses();
  const offenders = [];
  for (const file of vueFiles()) {
    const source = readFileSync(file, "utf8");
    const local = new Set();
    for (const block of source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)) {
      for (const name of definedClasses(block[1])) local.add(name);
    }
    const used = new Set(
      templateClasses(
        templateBody(source),
        source.replace(/<style\b[\s\S]*?<\/style>/g, ""),
      ),
    );
    const missing = [...used].filter(
      (token) =>
        !global.has(token) && !local.has(token) && !ALLOWLIST.has(token),
    );
    if (missing.length) {
      offenders.push(
        `${relative(UI_ROOT, file).split(sep).join("/")}: ${missing.join(", ")}`,
      );
    }
  }
  return offenders.sort();
}

test("template classes have a definition in the webui layer or the component style", () => {
  const offenders = undefinedClasses();
  assert.deepEqual(
    offenders,
    [],
    `these classes have no definition and are invisible on screen:\n${offenders.join("\n")}`,
  );
});
