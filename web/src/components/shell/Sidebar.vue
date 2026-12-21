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
 *
 * Icons are solid `.ak-ico` components from `@/ui/ak-icons`, not hand-drawn
 * path strings: a shared 24x24 mask vocabulary keeps the rail consistent with
 * the rest of the console, and every resource type gets a distinct silhouette
 * (Swarm = `Network`, Stack = `Layers`) so they are never mistaken for one
 * another.
 */
import { computed, type Component } from "vue";
import { useRoute } from "vue-router";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  CalendarClock,
  Container,
  GitBranch,
  Hammer,
  History,
  Layers,
  LayoutDashboard,
  Network,
  Play,
  RefreshCw,
  Rocket,
  Server,
  Settings,
  Terminal,
  Workflow,
  Wrench,
  X,
} from "@/ui/ak-icons";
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
  /** A solid `.ak-ico` icon component rendered at 18px. */
  icon: Component;
  count?: number;
}

interface NavGroup {
  label?: string;
  items: NavEntry[];
}

const overview = computed<NavEntry[]>(() => [
  { label: t("nav.dashboard"), to: "/", match: "/", icon: LayoutDashboard },
  { label: t("nav.containers"), to: "/containers", icon: Container },
  { label: t("nav.terminals"), to: "/terminals", icon: Terminal },
  { label: t("nav.stats"), to: "/stats", icon: BarChart3 },
]);

/** One distinct icon per resource type, so no two rows share a silhouette. */
const RESOURCE_ICONS: Record<UsableResource, Component> = {
  Server: Server,
  Swarm: Network,
  Stack: Layers,
  Deployment: Rocket,
  Build: Hammer,
  Repo: GitBranch,
  Procedure: Workflow,
  Action: Play,
  ResourceSync: RefreshCw,
  Builder: Wrench,
  Alerter: Bell,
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
      { label: t("nav.alerts"), to: "/alerts", icon: AlertTriangle },
      { label: t("nav.updates"), to: "/updates", icon: History },
    ],
  },
  {
    label: t("nav.operations"),
    items: [
      { label: t("nav.schedules"), to: "/schedules", icon: CalendarClock },
      { label: t("nav.settings"), to: "/settings", icon: Settings },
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
    class="ak-sidebar"
    :class="{ 'is-open': open }"
    :role="mobile ? 'dialog' : undefined"
    :aria-label="mobile ? t('nav.menu') : t('nav.primary')"
    :aria-modal="mobile && open ? true : undefined"
    :aria-hidden="mobile && !open ? true : undefined"
    :inert="mobile && !open"
    tabindex="-1"
  >
    <div v-if="mobile" class="ak-sidebar-head">
      <span>{{ t("nav.menu") }}</span>
      <button
        class="ak-icon-btn"
        type="button"
        :aria-label="t('nav.closeMenu')"
        :title="t('nav.closeMenu')"
        @click="emit('close')"
      >
        <X class="ak-ico" :size="18" aria-hidden="true" />
      </button>
    </div>

    <nav class="ak-nav" :aria-label="t('nav.primary')">
      <template v-for="(group, groupIndex) in groups" :key="groupIndex">
        <div v-if="group.label" class="ak-nav-group">
          <div class="ak-nav-group-head">
            <span class="ak-nav-caption">{{ group.label }}</span>
          </div>
          <RouterLink
            v-for="entry in group.items"
            :key="entry.to"
            class="ak-nav-item"
            :class="{ 'is-active': isActive(entry) }"
            :to="entry.to"
            :aria-current="isActive(entry) ? 'page' : undefined"
            @click="onNavigate"
          >
            <component :is="entry.icon" class="ak-nav-icon" :size="18" aria-hidden="true" />
            <span class="ak-nav-label">{{ entry.label }}</span>
            <span v-if="entry.count != null" class="ak-nav-count">{{ entry.count }}</span>
            <span v-if="railCollapsed" class="ak-nav-tip" aria-hidden="true">{{ entry.label }}</span>
          </RouterLink>
        </div>

        <template v-else>
          <RouterLink
            v-for="entry in group.items"
            :key="entry.to"
            class="ak-nav-item"
            :class="{ 'is-active': isActive(entry) }"
            :to="entry.to"
            :aria-current="isActive(entry) ? 'page' : undefined"
            @click="onNavigate"
          >
            <component :is="entry.icon" class="ak-nav-icon" :size="18" aria-hidden="true" />
            <span class="ak-nav-label">{{ entry.label }}</span>
            <span v-if="railCollapsed" class="ak-nav-tip" aria-hidden="true">{{ entry.label }}</span>
          </RouterLink>
        </template>
      </template>
    </nav>
  </aside>
</template>
