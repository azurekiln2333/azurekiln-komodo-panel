/**
 * Vue Router 4 wiring for the AzureKiln Komodo Panel.
 *
 * Every page is lazy loaded so the first paint only ships the shell. Route
 * names and paths mirror `komodo-main/ui/src/router.tsx` so deep links from
 * the original console keep working behind the proxy.
 *
 * Route ownership (auth gating) lives in `App.vue`, not in navigation guards:
 * a guard cannot render `BootScreen` / `WaitingForCore` / `UserDisabledPage`
 * without a flash, so the root component decides what to mount instead.
 *
 * The generic resource routes are the one place where upstream has pages that
 * have not landed in this snapshot (`@/pages/resources/*`). Those routes stay
 * registered against their real lazy imports so every deep link below resolves
 * against the production path tree.
 */

import {
  createRouter,
  createWebHistory,
  type RouteRecordRaw,
} from "vue-router";

/**
 * The console shell wrapping every authenticated route.
 */
const AppShell = () => import("@/components/shell/AppShell.vue");

/**
 * The 40 authenticated routes, all children of `AppShell`.
 *
 * Order matters: the literal `settings/*`, `updates/*`, `alerts/*` and
 * `user(s)/*` paths must precede the `:type` wildcard, otherwise
 * `/settings` would resolve `:type = "settings"`.
 */
export const shellRoutes: RouteRecordRaw[] = [
  { path: "", name: "dashboard", component: () => import("@/pages/dashboard/DashboardPage.vue") },

  { path: "containers", name: "containers", component: () => import("@/pages/containers/ContainersPage.vue") },
  { path: "terminals", name: "terminals", component: () => import("@/pages/terminals/TerminalsPage.vue") },
  { path: "stats", name: "stats", component: () => import("@/pages/stats/StatsPage.vue") },
  { path: "schedules", name: "schedules", component: () => import("@/pages/schedules/SchedulesPage.vue") },
  { path: "profile", name: "profile", component: () => import("@/pages/profile/ProfilePage.vue") },

  { path: "settings", name: "settings", component: () => import("@/pages/settings/SettingsPage.vue") },
  {
    path: "settings/login-providers/:id",
    name: "settings-login-provider",
    component: () => import("@/pages/settings/login/LoginProviderPage.vue"),
    props: true,
  },
  {
    path: "settings/trusted-issuers/:id",
    name: "settings-trusted-issuer",
    component: () => import("@/pages/settings/login/TrustedIssuerPage.vue"),
    props: true,
  },
  { path: "user-groups/:id", name: "user-group", component: () => import("@/pages/user/UserGroupPage.vue"), props: true },
  { path: "users/:id", name: "user", component: () => import("@/pages/user/UserPage.vue"), props: true },

  { path: "updates", name: "updates", component: () => import("@/pages/updates/UpdatesPage.vue") },
  { path: "updates/:id", name: "update", component: () => import("@/pages/updates/UpdatePage.vue"), props: true },

  { path: "alerts", name: "alerts", component: () => import("@/pages/alerts/AlertsPage.vue") },
  { path: "alerts/:id", name: "alert", component: () => import("@/pages/alerts/AlertPage.vue"), props: true },

  // ---- generic resource routes (`:type` is `servers`, `stacks`, …) --------
  // The list + detail pages of the generic engine. They are the last pages of
  // the port to land (`@/pages/resources/*`); the routes are registered now so
  // every deep link below resolves against a real path tree.
  { path: ":type", name: "resources", component: () => import("@/pages/resources/ResourcesPage.vue"), props: true },
  { path: ":type/:id", name: "resource", component: () => import("@/pages/resources/ResourcePage.vue"), props: true },

  // Stack service
  {
    path: ":type/:id/service/:service",
    name: "stack-service",
    component: () => import("@/pages/stack-service/StackServicePage.vue"),
    props: true,
  },

  // Docker sub-resources
  { path: ":type/:id/container/:container", name: "container", component: () => import("@/pages/docker/ContainerPage.vue"), props: true },
  { path: ":type/:id/network/:network", name: "network", component: () => import("@/pages/docker/NetworkPage.vue"), props: true },
  { path: ":type/:id/image/:image", name: "image", component: () => import("@/pages/docker/ImagePage.vue"), props: true },
  { path: ":type/:id/volume/:volume", name: "volume", component: () => import("@/pages/docker/VolumePage.vue"), props: true },

  // Swarm sub-resources
  { path: ":type/:id/swarm-node/:node", name: "swarm-node", component: () => import("@/pages/swarm/SwarmNodePage.vue"), props: true },
  { path: ":type/:id/swarm-stack/:stack", name: "swarm-stack", component: () => import("@/pages/swarm/SwarmStackPage.vue"), props: true },
  { path: ":type/:id/swarm-service/:service", name: "swarm-service", component: () => import("@/pages/swarm/SwarmServicePage.vue"), props: true },
  { path: ":type/:id/swarm-task/:task", name: "swarm-task", component: () => import("@/pages/swarm/SwarmTaskPage.vue"), props: true },
  { path: ":type/:id/swarm-config/:config", name: "swarm-config", component: () => import("@/pages/swarm/SwarmConfigPage.vue"), props: true },
  { path: ":type/:id/swarm-secret/:secret", name: "swarm-secret", component: () => import("@/pages/swarm/SwarmSecretPage.vue"), props: true },

  // Terminals (the deepest paths come first so they win over shorter matches)
  {
    path: ":type/:id/container/:container/terminal/:terminal",
    name: "container-terminal",
    component: () => import("@/pages/terminals/TerminalPage.vue"),
    props: true,
  },
  {
    path: ":type/:id/service/:service/terminal/:terminal",
    name: "service-terminal",
    component: () => import("@/pages/terminals/TerminalPage.vue"),
    props: true,
  },
  { path: ":type/:id/terminal/:terminal", name: "terminal", component: () => import("@/pages/terminals/TerminalPage.vue"), props: true },
];

/** Every route of the console, `login` included. */
export const routes: RouteRecordRaw[] = [
  {
    path: "/login",
    name: "login",
    component: () => import("@/pages/auth/LoginPage.vue"),
  },
  {
    path: "/",
    component: AppShell,
    children: shellRoutes,
  },
  // Unknown paths: keep the SPA mounted and let `App.vue` decide (a
  // missing resource type renders its own Not Found page).
  { path: "/:pathMatch(.*)*", name: "not-found", redirect: "/" },
];

const router = createRouter({
  history: createWebHistory(import.meta.env?.BASE_URL ?? "/"),
  routes,
  scrollBehavior(_to, _from, savedPosition) {
    return savedPosition ?? { top: 0 };
  },
});

export default router;
