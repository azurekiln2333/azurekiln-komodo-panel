<script setup lang="ts">
/**
 * Console topbar.
 *
 * Layout mirrors the reference shell: toggle + brand on the left, the omni
 * search trigger centred (hidden under 1024px where the icon takes over), and
 * the action cluster on the right — API docs, product docs, Core version,
 * shortcuts, websocket status, alerts, updates, locale/theme, account menu.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import LocaleThemeControls from "./LocaleThemeControls.vue";
import TopbarAlerts from "./TopbarAlerts.vue";
import TopbarUpdates from "./TopbarUpdates.vue";
import UserDropdown from "./UserDropdown.vue";
import WebsocketStatus from "./WebsocketStatus.vue";

const props = withDefaults(
  defineProps<{
    collapsed: boolean;
    mobile: boolean;
    drawerOpen: boolean;
  }>(),
  {},
);

const emit = defineEmits<{
  (e: "toggle-sidebar"): void;
  (e: "open-search"): void;
  (e: "open-shortcuts"): void;
}>();

const { t } = useI18n();

function unwrap<T>(value: unknown): T | undefined {
  return (value && typeof value === "object" && "value" in value
    ? (value as { value: T }).value
    : value) as T | undefined;
}

const versionQuery = useRead("GetVersion", {}, { refetchInterval: 30_000 }) as unknown as {
  data?: unknown;
};

const version = computed(
  () => unwrap<{ version?: string }>(versionQuery.data)?.version ?? "",
);

const toggleLabel = computed(() => {
  if (props.mobile) return props.drawerOpen ? t("nav.closeMenu") : t("nav.openMenu");
  return props.collapsed ? t("nav.expandSidebar") : t("nav.collapseSidebar");
});

const togglePath = computed(() => {
  if (props.mobile) {
    return props.drawerOpen ? "M18 6 6 18M6 6l12 12" : "M4 7h16M4 12h16M4 17h16";
  }
  return props.collapsed
    ? "M4 5h16v14H4V5Zm4 0v14m3-9 3 3-3 3"
    : "M4 5h16v14H4V5Zm4 0v14m7-9-3 3 3 3";
});
</script>

<template>
  <header class="topbar" :inert="mobile && drawerOpen">
    <div class="topbar-start">
      <button
        class="icon-btn nav-toggle"
        type="button"
        :aria-label="toggleLabel"
        :title="toggleLabel"
        aria-controls="app-sidebar"
        :aria-expanded="mobile ? drawerOpen : !collapsed"
        @click="emit('toggle-sidebar')"
      >
        <svg
          class="icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path :d="togglePath" />
        </svg>
      </button>

      <RouterLink to="/" class="brand brand-link" :title="t('app.title')">
        <img src="/favicon.svg" alt="" width="30" height="30" />
        <div>
          <h1>{{ t("app.title") }}</h1>
          <p>{{ t("app.subtitle") }}</p>
        </div>
      </RouterLink>
    </div>

    <div class="topbar-center">
      <button
        class="omni-trigger"
        type="button"
        :aria-label="t('search.open')"
        @click="emit('open-search')"
      >
        <svg
          class="icon"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.2-3.2" />
        </svg>
        <span>{{ t("search.label") }}</span>
        <span class="kbd">shift + s</span>
      </button>
    </div>

    <div class="top-actions">
      <a class="topbar-link hide-sm" href="/docs" target="_blank" rel="noreferrer noopener">
        {{ t("topbar.apiDocs") }}
      </a>
      <a
        class="topbar-link hide-sm"
        href="https://komo.do/docs/intro"
        target="_blank"
        rel="noreferrer noopener"
      >
        {{ t("topbar.docs") }}
      </a>
      <a
        v-if="version"
        class="topbar-link hide-sm mono"
        href="https://github.com/moghtech/komodo/releases"
        target="_blank"
        rel="noreferrer noopener"
        :title="t('topbar.versionTitle', { version })"
      >
        v{{ version }}
      </a>

      <button
        class="icon-btn hide-sm"
        type="button"
        :aria-label="t('shortcuts.title')"
        :title="t('shortcuts.title')"
        @click="emit('open-shortcuts')"
      >
        <svg
          class="icon icon-20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <rect x="2" y="6" width="20" height="12" rx="2" />
          <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8" />
        </svg>
      </button>

      <WebsocketStatus />
      <TopbarAlerts />
      <TopbarUpdates />

      <LocaleThemeControls compact />
      <UserDropdown />
    </div>
  </header>
</template>
