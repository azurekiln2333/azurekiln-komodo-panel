// End-to-end parity & wiring contract tests.
//
// These are static/contract tests: they read the four app entry files as text
// (plus the filesystem for the lazy-import targets) and assert the wiring the
// rest of the panel depends on, without needing a DOM, a bundler or Core:
//
//   - `web/src/router.ts` covers every route of `komodo-main/ui/src/router.tsx`
//     and every lazy import points at a file that exists on disk
//   - `web/src/App.vue` keeps the five-stage auth gate in order
//   - `web/src/main.ts` keeps the flash-free boot order
//   - `web/src/resources/index.ts` registers all eleven resource bundles

import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "../..");
const src = join(repo, "web/src");

const read = (relative) => readFileSync(join(src, relative), "utf8");

const routerSource = read("router.ts");
const appSource = read("App.vue");
const mainSource = read("main.ts");
const registrySource = read("resources/index.ts");

/** The route paths `router.ts` registers, in declaration order. */
function routePaths(source) {
  const paths = [];
  for (const match of source.matchAll(/\bpath:\s*"([^"]*)"/g)) {
    paths.push(match[1]);
  }
  return paths;
}

const shellRoutePaths = routePaths(
  routerSource.slice(
    routerSource.indexOf("export const shellRoutes"),
    routerSource.indexOf("export const routes"),
  ),
);

const allRoutePaths = routePaths(routerSource);

// ============== router: upstream parity ==============

test("router.ts registers the public routes of upstream", () => {
  assert.ok(allRoutePaths.includes("/login"), "/login");
  assert.ok(allRoutePaths.includes("/"), "the shell mount");
  assert.ok(allRoutePaths.includes("/:pathMatch(.*)*"), "the catch all");
});

test("router.ts covers every shell route of komodo-main/ui/src/router.tsx", () => {
  // Verbatim from upstream's `App` route tree.
  const upstream = [
    "",
    "containers",
    "terminals",
    "stats",
    "schedules",
    "profile",
    "settings",
    "settings/login-providers/:id",
    "settings/trusted-issuers/:id",
    "user-groups/:id",
    "users/:id",
    "updates",
    "updates/:id",
    "alerts",
    "alerts/:id",
    ":type",
    ":type/:id",
    ":type/:id/service/:service",
    ":type/:id/container/:container",
    ":type/:id/network/:network",
    ":type/:id/image/:image",
    ":type/:id/volume/:volume",
    ":type/:id/swarm-node/:node",
    ":type/:id/swarm-stack/:stack",
    ":type/:id/swarm-service/:service",
    ":type/:id/swarm-task/:task",
    ":type/:id/swarm-config/:config",
    ":type/:id/swarm-secret/:secret",
    ":type/:id/terminal/:terminal",
    ":type/:id/service/:service/terminal/:terminal",
    ":type/:id/container/:container/terminal/:terminal",
  ];
  for (const path of upstream) {
    assert.ok(
      shellRoutePaths.includes(path),
      `missing upstream route "${path}"`,
    );
  }
  assert.equal(
    shellRoutePaths.length,
    upstream.length,
    "no extra shell route beyond upstream",
  );
});

test("router.ts registers all three terminal routes", () => {
  const terminals = shellRoutePaths.filter((path) => path.endsWith("terminal/:terminal"));
  assert.deepEqual(terminals, [
    ":type/:id/container/:container/terminal/:terminal",
    ":type/:id/service/:service/terminal/:terminal",
    ":type/:id/terminal/:terminal",
  ]);
});

test("the deepest terminal paths are declared before the shorter docker ones", () => {
  // Vue Router 4 ranks static segments, but the declaration order still has to
  // keep `:container/terminal/:terminal` ahead of `:container/:terminal` so a
  // container id named `terminal` can never shadow the deeper route.
  const deep = shellRoutePaths.indexOf(":type/:id/container/:container/terminal/:terminal");
  const short = shellRoutePaths.indexOf(":type/:id/container/:container");
  assert.ok(deep >= 0 && short >= 0);
  assert.ok(deep > short, "terminal routes come after the docker sub-resources");
});

test("the literal settings / updates / alerts / user routes precede :type", () => {
  const typeIndex = shellRoutePaths.indexOf(":type");
  assert.ok(typeIndex > 0);
  for (const path of [
    "settings",
    "settings/login-providers/:id",
    "settings/trusted-issuers/:id",
    "users/:id",
    "user-groups/:id",
    "updates",
    "updates/:id",
    "alerts",
    "alerts/:id",
  ]) {
    assert.ok(
      shellRoutePaths.indexOf(path) < typeIndex,
      `"${path}" must be declared before the :type wildcard`,
    );
  }
});

test("every route has a unique name and no duplicate path", () => {
  const names = [...routerSource.matchAll(/\bname:\s*"([^"]*)"/g)].map((m) => m[1]);
  assert.equal(new Set(names).size, names.length, `duplicate route name: ${names}`);
  assert.equal(
    new Set(shellRoutePaths).size,
    shellRoutePaths.length,
    "duplicate shell route path",
  );
});

// ============== router: lazy imports exist ==============

/**
 * The generic resource pages (`/servers`, `/servers/:id`) all exist on disk
 * now that every resource folder has landed; no lazy import may be missing.
 */
test("every lazy import in router.ts points at a file on disk", () => {
  const specifiers = [...routerSource.matchAll(/import\("(@\/[^"]+)"\)/g)].map((m) => m[1]);
  assert.ok(specifiers.length >= 30, `only ${specifiers.length} lazy imports`);

  const missing = [];
  for (const specifier of specifiers) {
    const relative = specifier.replace(/^@\//, "");
    if (!existsSync(join(src, relative))) missing.push(specifier);
  }
  assert.deepEqual(missing, []);
});

test("the generic resource pages are wired and present", () => {
  for (const specifier of [
    "@/pages/resources/ResourcesPage.vue",
    "@/pages/resources/ResourcePage.vue",
  ]) {
    assert.ok(
      routerSource.includes(specifier),
      `router.ts does not wire ${specifier}`,
    );
    assert.ok(
      existsSync(join(src, specifier.replace(/^@\//, ""))),
      `${specifier} is not on disk`,
    );
  }
});

test("the shell and login components are wired by their real paths", () => {
  assert.ok(routerSource.includes('import("@/components/shell/AppShell.vue")'));
  assert.ok(routerSource.includes('import("@/pages/auth/LoginPage.vue")'));
});

// ============== app.vue: auth gate ==============

test("App.vue gates in the documented order", () => {
  const template = appSource.slice(appSource.indexOf("<template>"));
  const order = [
    'v-if="showBoot"',
    'v-else-if="showLogin"',
    'v-else-if="showWaiting"',
    'v-else-if="showDisabled"',
    'v-else-if="showConsole"',
  ];
  let previous = -1;
  for (const attribute of order) {
    const at = template.indexOf(attribute);
    assert.ok(at > previous, `"${attribute}" out of order or missing`);
    previous = at;
  }
});

test("App.vue mounts the five auth stages and the console overlays", () => {
  for (const component of [
    "BootScreen",
    "LoginPage",
    "ReauthModal",
    "UserDisabledPage",
    "WaitingForCore",
    "ToastStack",
  ]) {
    assert.ok(
      appSource.includes(`<${component}`),
      `App.vue does not render <${component}>`,
    );
  }
  assert.ok(appSource.includes("<RouterView />"));
});

test("App.vue reads the auth state module's real exports", () => {
  assert.ok(appSource.includes("useAuthState"));
  // The module exports the three flags as plain refs, not under `state`.
  for (const flag of ["jwtRedeemReady", "passkeyPending", "totpPending"]) {
    assert.ok(appSource.includes(flag), `App.vue does not read ${flag}`);
  }
  assert.ok(!/auth\.state\?/.test(appSource), "no speculative state wrapper");
});

test("App.vue runs the root side effects exactly once", () => {
  for (const call of ["useTheme()", "setupResetOnUserChange()", "startSocketManager()"]) {
    const occurrences = appSource.split(call).length - 1;
    assert.equal(occurrences, 1, `${call} must run once, found ${occurrences}`);
  }
});

test("App.vue does not duplicate the shell's global overlays", () => {
  // `AppShell` mounts OmniSearch / KeyboardShortcuts, which register their own
  // document key handlers: a second copy in App.vue would double bind them.
  assert.ok(!appSource.includes("<OmniSearch"));
  assert.ok(!appSource.includes("<KeyboardShortcuts"));
});

// ============== main.ts: boot order ==============

test("main.ts keeps the flash free boot order", () => {
  const styles = mainSource.indexOf('import "@/styles/index.css"');
  const cleanup = mainSource.indexOf("cleanupStoredState();");
  const mount = mainSource.indexOf('app.mount("#app")');
  assert.ok(styles > 0, "stylesheet import");
  assert.ok(cleanup > styles, "stored state is cleaned after the stylesheet");
  assert.ok(mount > cleanup, "mount comes last");
});

test("main.ts uses the router, the error handler and no top-level await", () => {
  assert.ok(mainSource.includes("createApp(App)"));
  assert.ok(mainSource.includes("app.use(router)"));
  assert.ok(mainSource.includes("app.config.errorHandler"));
  assert.ok(!/\bawait\b/.test(mainSource.replace(/\/\*[\s\S]*?\*\//g, "")), "no await");
});

test("main.ts cleans both stale drafts and stale view keys, guarded", () => {
  assert.ok(mainSource.includes("clearLocalDrafts("));
  assert.ok(mainSource.includes("clearStaleViewKeys(localStorage)"));
  const guards = mainSource.split("try {").length - 1;
  assert.ok(guards >= 2, "each cleanup is guarded");
});

// ============== resources/index.ts: registry ==============

test("resources/index.ts imports all eleven resource bundles", () => {
  const upstream = [
    "Server",
    "Swarm",
    "Stack",
    "Deployment",
    "Build",
    "Repo",
    "Procedure",
    "Action",
    "ResourceSync",
    "Builder",
    "Alerter",
  ];
  for (const type of upstream) {
    assert.ok(
      new RegExp(`\\b${type}: `).test(registrySource),
      `RESOURCE_COMPONENTS is missing ${type}`,
    );
  }
});

test("resources/index.ts imports every bundle from its resource folder", () => {
  // No resource may be hand-assembled inline in the registry: every one of the
  // eleven types must come from the folder's own `<Type>Components` export, or
  // a folder can drift from what the generic engine renders.
  for (const [type, name] of [
    ["Server", "ServerComponents"],
    ["Swarm", "SwarmComponents"],
    ["Stack", "StackComponents"],
    ["Deployment", "DeploymentComponents"],
    ["Build", "BuildComponents"],
    ["Repo", "RepoComponents"],
    ["Procedure", "ProcedureComponents"],
    ["Action", "ActionComponents"],
    ["ResourceSync", "ResourceSyncComponents"],
    ["Builder", "BuilderComponents"],
    ["Alerter", "AlerterComponents"],
  ]) {
    assert.ok(
      registrySource.includes(`import { ${name} } from "@/resources/`),
      `${name} is not imported from its resource folder`,
    );
    assert.ok(
      registrySource.includes(`${type}: normalizeBundle(${name}),`),
      `${type} is not registered from ${name}`,
    );
  }
});

test("resources/index.ts keeps every registry helper exported", () => {
  for (const name of [
    "RESOURCE_COMPONENTS",
    "registerResource",
    "resourceComponents",
    "resourceIcon",
    "hasResourceComponents",
  ]) {
    assert.ok(
      new RegExp(`export (const|function) ${name}\\b`).test(registrySource),
      `${name} is not exported`,
    );
  }
});

test("resources/index.ts exports ResourceComponents with all eleven types", () => {
  // `@/resources/shared/registry` reads the map under its upstream name
  // (`resources.ResourceComponents`) and falls back to `RESOURCE_COMPONENTS`.
  // Both bindings must be real exports or Rollup reports
  // "ResourceComponents is not exported by resources/index.ts".
  assert.ok(
    /export (const|function) ResourceComponents\b/.test(registrySource),
    "ResourceComponents is not exported",
  );
  assert.ok(
    /export (const|function) RESOURCE_COMPONENTS\b/.test(registrySource),
    "RESOURCE_COMPONENTS is not exported",
  );

  const upstream = [
    "Server",
    "Swarm",
    "Stack",
    "Deployment",
    "Build",
    "Repo",
    "Procedure",
    "Action",
    "ResourceSync",
    "Builder",
    "Alerter",
  ];
  assert.equal(upstream.length, 11);

  // Both the import block and the `RESOURCE_COMPONENTS` literal must carry
  // every type: a missing key is a resource page rendering the fallback.
  const registryLiteral = registrySource.slice(
    registrySource.indexOf("export const RESOURCE_COMPONENTS"),
    registrySource.indexOf("export const ResourceComponents"),
  );
  assert.ok(registryLiteral.length > 0, "RESOURCE_COMPONENTS literal not found");

  for (const type of upstream) {
    assert.ok(
      new RegExp(`\\b${type}: normalizeBundle\\(`).test(registryLiteral),
      `RESOURCE_COMPONENTS is missing ${type}`,
    );
  }
  assert.equal(
    [...registryLiteral.matchAll(/\b\w+: normalizeBundle\(/g)].length,
    11,
    "RESOURCE_COMPONENTS must hold exactly eleven entries",
  );
});

test("resources/index.ts re-exports the shared target helpers", () => {
  for (const name of [
    "RESOURCE_TARGETS",
    "SIDEBAR_RESOURCES",
    "SETTINGS_RESOURCES",
    "isResourceType",
    "resourceTypeOfPath",
    "resourceTypeParam",
    "usableResourcePath",
  ]) {
    assert.ok(registrySource.includes(name), `${name} is not re-exported`);
  }
  assert.ok(registrySource.includes("export type { UsableResource, UsableResourceTarget }"));
});

test("resources/index.ts imports only modules that exist", () => {
  const specifiers = [...registrySource.matchAll(/from "(@\/[^"]+)"/g)].map((m) => m[1]);
  assert.ok(specifiers.length > 0);
  for (const specifier of specifiers) {
    const relative = specifier.replace(/^@\//, "");
    const candidates = [
      relative,
      `${relative}.ts`,
      `${relative}/index.ts`,
      `${relative}.vue`,
    ];
    assert.ok(
      candidates.some((candidate) => existsSync(join(src, candidate))),
      `registry import "${specifier}" does not resolve`,
    );
  }
});

test("the registry normalizes bundle shape differences at registration", () => {
  // Eleven folders landed in parallel: `Info` may be a standalone component
  // and `useFull` may hand back a `Ref`. The registry is the one place
  // allowed to reconcile that. Icons are always real components (Lucide SVG),
  // so the old text-glyph adapter is gone.
  assert.ok(registrySource.includes("function normalizeBundle("));
  assert.ok(registrySource.includes("unref("));
  assert.ok(!registrySource.includes("function glyphComponent("));
  assert.ok(!registrySource.includes("bundle.Icon = "));
});

// ============== cross file: resource pages reachable from the sidebar ==============

test("every sidebar resource has a registry entry and a route", () => {
  const types = [
    "Server",
    "Swarm",
    "Stack",
    "Deployment",
    "Build",
    "Repo",
    "Procedure",
    "Action",
    "ResourceSync",
    "Builder",
    "Alerter",
  ];
  for (const type of types) {
    assert.ok(new RegExp(`\\b${type}: `).test(registrySource), `${type} in registry`);
  }
  assert.ok(shellRoutePaths.includes(":type"));
  assert.ok(shellRoutePaths.includes(":type/:id"));
});
