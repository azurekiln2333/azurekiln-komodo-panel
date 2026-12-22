// Guards against render-loop regressions in function-style registry components.
//
// A registry component written as a plain arrow function
// (`const XIcon: Component = (props) => { ... }`) is a Vue *functional*
// component: Vue calls the function body on every render. Calling a hook that
// creates a query observer there (`useRead`, `useSwarm`, `useQuery`,
// `useListItemQuery`, ...) registers a fresh observer, `watch` and cache
// subscription per render. The `useQuery` key watcher flushes synchronously and
// writes reactive state while the render effect is running, which re-triggers
// that render — an infinite loop that freezes the tab.
//
// That is exactly what froze `/swarms/:id`: `SwarmState` created a
// `ListSwarms` observer inside its body. The fix is `defineComponent` with a
// `setup()` that runs once, so this test fails if the pattern comes back.
//
// The check reads an explicit list of registry entry points (no directory
// walking) and parses each `const X: Component = (props) => { ... }` or
// `const X: Component = defineComponent({ ... })` block.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const WEB_SRC = join(ROOT, "web", "src");

/** Registry entry points that declare component values with `h()`. */
const FILES = [
  "resources/swarm/index.ts",
  "resources/stack/index.ts",
  "resources/deployment/index.ts",
  "resources/build/index.ts",
  "resources/repo/index.ts",
  "resources/server/index.ts",
  "resources/alerter/index.ts",
  "resources/builder/index.ts",
  "resources/action/index.ts",
  "resources/procedure/index.ts",
  "resources/sync/index.ts",
];

/**
 * Hooks that create a query observer / reactive subscription. Calling any of
 * these from a render body leaks one per render and can loop.
 */
const OBSERVER_HOOKS = [
  "useRead",
  "useQuery",
  "useReadRequest",
  "useListItemQuery",
  "useSwarm",
  "useFullSwarm",
  "useDeployment",
  "useFullDeployment",
  "useDeploymentActionState",
  "usePermissions",
  "useConfigCanWrite",
];

/**
 * The component block starting at `const <name>: Component = `.
 * Returns the raw source of the declaration (arrow body or defineComponent
 * call), or undefined when the constant is not declared that way.
 */
function componentBlock(source, name) {
  const marker = new RegExp(
    String.raw`const\s+${name}\s*:\s*Component\s*=\s*`,
    "g",
  );
  const match = marker.exec(source);
  if (!match) return undefined;
  const start = match.index;

  let i = match.index + match[0].length;
  const isDefineComponent = source.startsWith("defineComponent", i);

  if (isDefineComponent) {
    // Balanced parentheses from the `defineComponent(` call.
    const open = source.indexOf("(", i);
    let depth = 0;
    for (let j = open; j < source.length; j += 1) {
      const ch = source[j];
      if (ch === "(") depth += 1;
      else if (ch === ")") {
        depth -= 1;
        if (depth === 0) return source.slice(start, j + 1);
      }
    }
    return source.slice(start);
  }

  // Arrow function: take its body, balanced braces, or the expression.
  const arrow = source.indexOf("=>", i);
  if (arrow === -1) return source.slice(start);
  let k = arrow + 2;
  while (k < source.length && /\s/.test(source[k])) k += 1;
  if (source[k] !== "{") {
    // Expression body: up to the terminating semicolon at depth 0.
    let depth = 0;
    for (let j = k; j < source.length; j += 1) {
      const ch = source[j];
      if (ch === "(" || ch === "[" || ch === "{") depth += 1;
      else if (ch === ")" || ch === "]" || ch === "}") depth -= 1;
      else if (ch === ";" && depth === 0) return source.slice(start, j + 1);
    }
    return source.slice(start);
  }
  let depth = 0;
  for (let j = k; j < source.length; j += 1) {
    const ch = source[j];
    if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(start, j + 1);
    }
  }
  return source.slice(start);
}

/** Every `const <Name>: Component = ...` name in a file. */
function componentNames(source) {
  const names = [];
  const re = /const\s+([A-Za-z0-9_]+)\s*:\s*Component\s*=/g;
  let match;
  while ((match = re.exec(source)) !== null) names.push(match[1]);
  return names;
}

/** Strip comments so documentation mentioning a hook is not flagged. */
function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/[^\n]*/g, "$1");
}

test("registry components that create queries declare them in setup()", () => {
  const violations = [];

  for (const relativePath of FILES) {
    const full = join(WEB_SRC, relativePath);
    let source;
    try {
      source = readFileSync(full, "utf8");
    } catch {
      continue; // A bundle that is not in this tree yet.
    }

    const code = stripComments(source);

    for (const name of componentNames(code)) {
      const block = componentBlock(code, name);
      if (!block) continue;
      // defineComponent + setup runs the hooks once: safe by construction.
      if (block.includes("defineComponent")) continue;

      for (const hook of OBSERVER_HOOKS) {
        const call = new RegExp(String.raw`\b${hook}\s*\(`);
        if (call.test(block)) {
          violations.push(
            `${relativePath}: ${name} is a functional component and calls ${hook}() in its body`,
          );
        }
      }
    }
  }

  assert.deepEqual(
    violations,
    [],
    "render bodies must not create query observers; use defineComponent({ setup() { ... } })",
  );
});

test("the retired status-badge class is not built with h()", () => {
  const violations = [];

  for (const relativePath of FILES) {
    const full = join(WEB_SRC, relativePath);
    let source;
    try {
      source = readFileSync(full, "utf8");
    } catch {
      continue;
    }
    const code = stripComments(source);
    // `class: "status-badge"` inside an h() props object: the template-class
    // guard only reads .vue templates, so this renders unstyled.
    if (/"status-badge"/.test(code)) {
      violations.push(relativePath);
    }
  }

  assert.deepEqual(
    violations,
    [],
    "use the shared StatusBadge component instead of class \"status-badge\" in h()",
  );
});
