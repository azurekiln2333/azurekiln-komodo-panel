<script setup lang="ts">
/**
 * Console sidebar.
 *
 * Groups mirror Komodo exactly:
 *   Overview      Dashboard, Containers, Terminals, Stats
 *   Resources     Servers, Swarms, Stacks, Deployments, Builds, Repos,
 *                 Procedures, Actions, Syncs
 *   Notifications Alerts, Updates
 *   Operations    Schedules, Settings
 *
 * Collapse is a width/opacity animation (never `display: none` on the label),
 * so the 236px -> 68px rail transition reads as one motion. In the collapsed
 * rail each item shows a `.nav-tip` label on hover/focus, which keeps an
 * icon-only rail discoverable.
 */
import { computed } from "vue";
import { useRoute } from "vue-router";
import { useI18n } from "@/i18n";
import { SIDEBAR_RESOURCES, usableResourcePath } from "@/lib/targets";
import type { UsableResource } from "@/lib/targets";

const props = withDefaults(
  defineProps<{
    /** 68px icon rail (desktop only). */
    collapsed?: boolean;
    /** Mobile drawer is open. */
    open?: boolean;
    /** Render the drawer close button. */
    mobile?: boolean;
  }>(),
  { collapsed: false, open: false, mobile: false },
);

const emit = defineEmits<{ (e: "navigate"): void; (e: "close"): void }>();

const { t } = useI18n();
const route = useRoute();

interface NavEntry {
  label: string;
  to: string;
  /** Matches nested routes too (`/servers/foo`). */
  match?: string;
  icon: string;
  count?: number;
}

interface NavGroup {
  label?: string;
  items: NavEntry[];
}

/** Icon path data, 24x24 stroke geometry. Kept here so the rail has no deps. */
const ICONS: Record<string, string> = {
  dashboard: "M3 13h8V3H3v10Zm10 8h8v-6h-8v6ZM3 21h8v-6H3v6Zm10-10h8V3h-8v8Z",
  container: "M3 8h4v4H3V8Zm5 0h4v4H8V8Zm5 0h4v4h-4V8ZM3 13h4v4H3v-4Zm5 0h4v4H8v-4Zm5 0h4v4h-4v-4Zm5-5h3v4h-3V8Z",
  terminal: "m6 8 4 4-4 4M13 16h5",
  stats: "M4 19V5m0 14h16M8 19v-6m4 6V8m4 11v-4",
  server: "M4 5h16v5H4V5Zm0 9h16v5H4v-5ZM7 7.5h.01M7 16.5h.01",
  swarm: "m12 3 8 4.5-8 4.5-8-4.5L12 3Zm8 9-8 4.5L4 12m16 4.5-8 4.5-8-4.5",
  stack: "m12 3 9 5-9 5-9-5 9-5Zm9 9-9 5-9-5m18 4-9 5-9-5",
  deployment: "M5 15c0-4 3-7 7-7h2l-2-2m2 2-2 2m5 3v3a2 2 0 0 1-2 2H6",
  build: "m14 5 5 5M4 20l4-1 9-9a2.8 2.8 0 0 0-4-4l-9 9-1 4Z",
  repo: "M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4Zm3 0v13m0 0a3 3 0 0 1 0-6",
  procedure: "M4 7h6a4 4 0 0 1 4 4v6m0 0 3-3m-3 3-3-3M4 17h3",
  action: "m5 4 14 8-14 8V4Z",
  sync: "M4 9a6 6 0 0 1 10-3l2 2M20 15a6 6 0 0 1-10 3l-2-2m12-8v4h-4M4 19v-4h4",
  alert: "M12 3 2 20h20L12 3Zm0 6v5m0 3h.01",
  update: "M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0",
  schedule: "M4 6h16v14H4V6Zm4-3v4m8-4v4M4 11h16",
  settings:
    "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8-3-1.8-.6.5-1.9-1.6-1.6-1.9.5L14.6 4h-5.2l-.6 1.9-1.9-.5L5.3 7l.5 1.9L4 12l1.8.6-.5 1.9 1.6 1.6 1.9-.5.6 1.9h5.2l.6-1.9 1.9.5 1.6-1.6-.5-1.9L20 12Z",
};

const overview = computed<NavEntry[]>(() => [
  { label: t("nav.dashboard"), to: "/", match: "/", icon: ICONS.dashboard },
  { label: t("nav.containers"), to: "/containers", icon: ICONS.container },
  { label: t("nav.terminals"), to: "/terminals", icon: ICONS.terminal },
  { label: t("nav.stats"), to: "/stats", icon: ICONS.stats },
]);

const RESOURCE_ICONS: Record<UsableResource, string> = {
  Server: ICONS.server,
  Swarm: ICONS.swarm,
  Stack: ICONS.stack,
  Deployment: ICONS.deployment,
  Build: ICONS.build,
  Repo: ICONS.repo,
  Procedure: ICONS.procedure,
  Action: ICONS.action,
  ResourceSync: ICONS.sync,
  Builder: ICONS.build,
  Alerter: ICONS.alert,
};

const resources = computed<NavEntry[]>(() =>
  SIDEBAR_RESOURCES.map((type) => ({
    label: t(`nav.${type}`),
    to: `/${usableResourcePath(type)}`,
    icon: RESOURCE_ICONS[type],
  })),
);

const groups = computed<NavGroup[]>(() => [
  { items: overview.value },
  { label: t("nav.resourcesGroup"), items: resources.value },
  {
    label: t("nav.notifications"),
    items: [
      { label: t("nav.alerts"), to: "/alerts", icon: ICONS.alert },
      { label: t("nav.updates"), to: "/updates", icon: ICONS.update },
    ],
  },
  {
    label: t("nav.operations"),
    items: [
      { label: t("nav.schedules"), to: "/schedules", icon: ICONS.schedule },
      { label: t("nav.settings"), to: "/settings", icon: ICONS.settings },
    ],
  },
]);

/** Dashboard ("/") only matches exactly; everything else matches its subtree. */
function isActive(entry: NavEntry): boolean {
  const path = route.path;
  if (entry.to === "/") return path === "/";
  return path === entry.to || path.startsWith(`${entry.to}/`);
}

const railCollapsed = computed(() => props.collapsed && !props.mobile);

function onNavigate() {
  emit("navigate");
}
</script>

<template>
  <aside
    id="app-sidebar"
    class="sidebar"
    :class="{ 'is-open': open }"
    :role="mobile ? 'dialog' : undefined"
    :aria-label="mobile ? t('nav.menu') : t('nav.primary')"
    :aria-modal="mobile && open ? true : undefined"
    :aria-hidden="mobile && !open ? true : undefined"
    :inert="mobile && !open"
    tabindex="-1"
  >
    <div v-if="mobile" class="sidebar-head">
      <span>{{ t("nav.menu") }}</span>
      <button
        class="icon-btn"
        type="button"
        :aria-label="t('nav.closeMenu')"
        :title="t('nav.closeMenu')"
        @click="emit('close')"
      >
        <svg
          class="icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
        >
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      </button>
    </div>

    <nav class="nav" :class="{ 'is-collapsed': railCollapsed }" :aria-label="t('nav.primary')">
      <template v-for="(group, groupIndex) in groups" :key="groupIndex">
        <div v-if="group.label" class="nav-group">
          <div class="nav-group-head">
            <span class="nav-group-label">{{ group.label }}</span>
          </div>
          <RouterLink
            v-for="entry in group.items"
            :key="entry.to"
            class="nav-item"
            :class="{ active: isActive(entry) }"
            :to="entry.to"
            :aria-current="isActive(entry) ? 'page' : undefined"
            @click="onNavigate"
          >
            <svg
              class="icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path :d="entry.icon" />
            </svg>
            <span class="name">{{ entry.label }}</span>
            <span v-if="entry.count != null" class="count">{{ entry.count }}</span>
            <span v-if="railCollapsed" class="nav-tip">{{ entry.label }}</span>
          </RouterLink>
        </div>

        <template v-else>
          <RouterLink
            v-for="entry in group.items"
            :key="entry.to"
            class="nav-item"
            :class="{ active: isActive(entry) }"
            :to="entry.to"
            :aria-current="isActive(entry) ? 'page' : undefined"
            @click="onNavigate"
          >
            <svg
              class="icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path :d="entry.icon" />
            </svg>
            <span class="name">{{ entry.label }}</span>
            <span v-if="railCollapsed" class="nav-tip">{{ entry.label }}</span>
          </RouterLink>
        </template>
      </template>
    </nav>
  </aside>
</template>
