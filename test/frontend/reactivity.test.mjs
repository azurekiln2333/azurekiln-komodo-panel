// Regression tests for the shell's stored refs (`web/src/ui/reactivity.ts`).
//
// `useStoredRef` used to return a hand-rolled `{ get value, set value }`
// object cast to `Ref<T>`. TypeScript was happy, but the object carried no
// Vue ref flag, so Vue's template unwrapping skipped it: passing it to
// `<Sidebar :collapsed="collapsed" />` delivered the object itself (always
// truthy) instead of the boolean. That locked the sidebar into its collapsed
// rail while `.layout` stayed 236px wide.
//
// These tests pin the contract that makes template unwrapping work:
//   - `isRef(...)` is true (the object is a genuine Vue ref);
//   - the default `false` reads as a falsy boolean, never a truthy object;
//   - writing `.value` persists JSON to `localStorage`;
//   - an existing stored value is read back on creation.

import test from "node:test";
import assert from "node:assert/strict";

// Minimal browser globals: `reactivity.ts` only touches `localStorage`.
/** @type {Map<string, string>} */
const store = new Map();
globalThis.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => {
    store.set(key, String(value));
  },
  removeItem: (key) => {
    store.delete(key);
  },
  clear: () => {
    store.clear();
  },
};

const { isRef } = await import("vue");
const { unwrap, useStoredRef, useStoredBoolean } = await import(
  "../../web/src/ui/reactivity.ts"
);

test("useStoredRef returns a genuine Vue ref", () => {
  store.clear();
  const collapsed = useStoredRef("test.key", false);

  assert.equal(isRef(collapsed), true);
  assert.equal(collapsed.__v_isRef, true);
});

test("useStoredBoolean returns a genuine, falsy-by-default ref", () => {
  store.clear();
  const collapsed = useStoredBoolean("test.bool", false);

  assert.equal(isRef(collapsed), true);
  // The old plain-object shim was always truthy; the unwrapped value must not be.
  assert.equal(Boolean(collapsed.value), false);
  assert.equal(unwrap(collapsed), false);
});

test("writing .value persists JSON to localStorage", () => {
  store.clear();
  const collapsed = useStoredRef("test.persist", false);

  collapsed.value = true;
  assert.equal(collapsed.value, true);
  assert.equal(store.get("test.persist"), "true");

  collapsed.value = false;
  assert.equal(store.get("test.persist"), "false");
});

test("useStoredRef reads an existing stored value on creation", () => {
  store.clear();
  store.set("test.existing", "true");

  const collapsed = useStoredRef("test.existing", false);
  assert.equal(collapsed.value, true);
});

test("useStoredBoolean stays boolean across a round trip", () => {
  store.clear();
  const first = useStoredBoolean("test.roundtrip", false);
  assert.equal(first.value, false);

  first.value = true;
  const second = useStoredBoolean("test.roundtrip", false);
  assert.equal(second.value, true);
});

test("unwrap passes plain values through and reads refs", () => {
  store.clear();
  assert.equal(unwrap(useStoredBoolean("test.unwrap", false)), false);
  assert.equal(unwrap(true), true);
  assert.equal(unwrap(undefined), undefined);
});
