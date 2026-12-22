// Guards against Vue query hooks being called inside a `computed()` getter.
//
// `useRead`, `useQuery`, `useUser`, `useCanCreate`, `useFull*` and `useStack`
// all register reactive effects / watchers. Calling one inside a `computed`
// getter re-registers them every time the computed invalidates, which is a
// runaway feedback loop (the UI freezes, and the number of live watchers
// grows without bound). Hooks must be hoisted to setup scope.
//
// This test walks every `.vue` / `.ts` file under `web/src`, extracts each
// `computed(` call with a paren-balanced scan, and asserts none of the banned
// hook names appear inside the getter body.
//
// `web/src/api/komodo-client/` is excluded: the vendored generated client
// never calls our hooks.

import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const UI_ROOT = join(process.cwd(), "web", "src");
const EXCLUDED_DIRS = new Set([join("api", "komodo-client")]);
const SCANNED_EXTENSIONS = [".vue", ".ts"];

/** Hooks that register reactive effects and must not run inside `computed()`. */
const BANNED_HOOKS =
  /\b(useRead|useQuery|useUser|useCanCreate|useFull\w*|useStack)\s*\(/g;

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

/**
 * Blank out comments, strings and template literals so a `computed()` inside
 * a comment or a string literal is not mistaken for a real call, and a hook
 * name inside a string is not mistaken for an invocation. Character offsets
 * are preserved so error locations still point at the original source.
 */
function scrub(source) {
  const out = source.split("");
  const blank = (from, to) => {
    for (let i = from; i < to; i++) {
      if (out[i] !== "\n") out[i] = " ";
    }
  };

  let i = 0;
  const n = source.length;
  while (i < n) {
    const c = source[i];
    const next = source[i + 1];

    if (c === "/" && next === "/") {
      let j = i + 2;
      while (j < n && source[j] !== "\n") j++;
      blank(i, j);
      i = j;
      continue;
    }

    if (c === "/" && next === "*") {
      let j = i + 2;
      while (j < n && !(source[j] === "*" && source[j + 1] === "/")) j++;
      blank(i, Math.min(j + 2, n));
      i = j + 2;
      continue;
    }

    if (c === '"' || c === "'" || c === "`") {
      const quote = c;
      let j = i + 1;
      while (j < n) {
        if (source[j] === "\\") {
          j += 2;
          continue;
        }
        if (source[j] === quote) break;
        j++;
      }
      // Keep the quotes' offsets blanked but leave `${...}` interpolations:
      // a hook call inside a template interpolation is still real code.
      if (quote === "`") {
        let k = i + 1;
        while (k < j) {
          if (source[k] === "$" && source[k + 1] === "{") {
            let depth = 1;
            let m = k + 2;
            while (m < j && depth > 0) {
              if (source[m] === "{") depth++;
              else if (source[m] === "}") depth--;
              m++;
            }
            blank(k + 2, m - 1);
            k = m;
            continue;
          }
          out[k] = " ";
          k++;
        }
      } else {
        blank(i + 1, j);
      }
      i = j + 1;
      continue;
    }

    i++;
  }

  return out.join("");
}

/** Offsets where `computed(` starts (word boundary, not a member call). */
function computedCallStarts(scrubbed) {
  const starts = [];
  const re = /\bcomputed\s*\(/g;
  let m;
  while ((m = re.exec(scrubbed))) {
    // Skip `foo.computed(...)` and `x?.computed(...)`.
    const before = scrubbed[m.index - 1];
    if (before === "." || before === "?") continue;
    starts.push(m.index);
  }
  return starts;
}

/** The getter body of the `computed(...)` call starting at `start`. */
function computedCallBody(scrubbed, start) {
  const open = scrubbed.indexOf("(", start);
  let depth = 0;
  let i = open;
  for (; i < scrubbed.length; i++) {
    if (scrubbed[i] === "(") depth++;
    else if (scrubbed[i] === ")") {
      depth--;
      if (depth === 0) break;
    }
  }
  return { body: scrubbed.slice(open, i + 1), open, close: i };
}

function lineOf(source, offset) {
  return source.slice(0, offset).split("\n").length;
}

test("no query hook is called inside a computed() getter", () => {
  const files = uiSourceFiles();
  assert.ok(files.length > 100, `expected many UI files, found ${files.length}`);

  const offenders = [];
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    const scrubbed = scrub(source);

    for (const start of computedCallStarts(scrubbed)) {
      const { body, open } = computedCallBody(scrubbed, start);
      BANNED_HOOKS.lastIndex = 0;
      let m;
      while ((m = BANNED_HOOKS.exec(body))) {
        const offset = open + m.index;
        offenders.push(
          `${relative(UI_ROOT, file)}:${lineOf(source, offset)}: ${m[1]}() inside computed()`,
        );
      }
    }
  }

  assert.deepEqual(
    offenders,
    [],
    `query hooks must be hoisted out of computed():\n${offenders.join("\n")}`,
  );
});

test("dashboard resource icons never register queries on each render", () => {
  for (const type of ["Swarm", "Stack", "Deployment"]) {
    const path = join(UI_ROOT, "resources", type.toLowerCase(), "index.ts");
    const source = scrub(readFileSync(path, "utf8"));
    const start = source.indexOf("const " + type + "Icon:");
    const end = source.indexOf(type + "Icon.displayName", start);
    assert.ok(start >= 0 && end > start, type);
    const block = source.slice(start, end);
    // `defineComponent({ setup() { ... } })` runs its hooks exactly once per
    // mounted icon, so a query observer there is safe. A functional component
    // (plain arrow body) re-runs them on every render and must not register.
    if (/defineComponent\s*\(/.test(block)) continue;
    assert.doesNotMatch(
      block,
      /use(?:Swarm|StackListItem|Deployment|Read|Query|ListItemQuery)\s*[(]/,
      type + " icon must use the shared item cache when rendering",
    );
  }
});

test("the guard actually catches a hook nested in a computed()", () => {
  const sample = `const x = computed(() => useRead("GetCoreInfo", {}).data.value);`;
  const scrubbed = scrub(sample);
  const [start] = computedCallStarts(scrubbed);
  assert.ok(start !== undefined, "computed() call should be found");
  const { body } = computedCallBody(scrubbed, start);
  BANNED_HOOKS.lastIndex = 0;
  assert.match(body, BANNED_HOOKS);
});

test("nested parens inside computed() are still scanned", () => {
  const sample = `const x = computed(() => {\n  if (a) return useCanCreate(type).value;\n  return useRead("GetCoreInfo", {}).data.value ?? false;\n});`;
  const scrubbed = scrub(sample);
  const [start] = computedCallStarts(scrubbed);
  const { body } = computedCallBody(scrubbed, start);
  BANNED_HOOKS.lastIndex = 0;
  const found = [...body.matchAll(BANNED_HOOKS)].map((m) => m[1]);
  assert.deepEqual(found, ["useCanCreate", "useRead"]);
});

test("hook names in comments or strings do not trip the guard", () => {
  const sample = `// useRead("GetCoreInfo", {}) is banned here\nconst msg = "useQuery(x)";\nconst ok = computed(() => plainValue.value);`;
  const scrubbed = scrub(sample);
  const [start] = computedCallStarts(scrubbed);
  assert.ok(start !== undefined);
  const { body } = computedCallBody(scrubbed, start);
  BANNED_HOOKS.lastIndex = 0;
  assert.equal(BANNED_HOOKS.test(body), false);
});
