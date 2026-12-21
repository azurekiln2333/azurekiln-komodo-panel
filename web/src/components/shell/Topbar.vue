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
import { HelpCircle, Menu, PanelLeftClose, PanelLeftOpen, Search, X } from "@/ui/ak-icons";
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

const ToggleIcon = computed(() => {
  if (props.mobile) return props.drawerOpen ? X : Menu;
  return props.collapsed ? PanelLeftOpen : PanelLeftClose;
});
</script>

<template>
  <header class="ak-topbar" :inert="mobile && drawerOpen">
    <div class="ak-topbar-start">
      <button
        class="ak-icon-btn nav-toggle"
        type="button"
        :aria-label="toggleLabel"
        :title="toggleLabel"
        aria-controls="app-sidebar"
        :aria-expanded="mobile ? drawerOpen : !collapsed"
        @click="emit('toggle-sidebar')"
      >
        <component :is="ToggleIcon" class="ak-ico" :size="20" aria-hidden="true" />
      </button>

      <RouterLink to="/" class="ak-brand" :title="t('app.title')">
        <span class="ak-brand-mark">
          <img src="/favicon.svg" alt="" width="30" height="30" />
        </span>
        <h1 class="ak-brand-name">{{ t("app.title") }}</h1>
        <p class="ak-brand-sub">{{ t("app.subtitle") }}</p>
      </RouterLink>
    </div>

    <div class="ak-topbar-center">
      <button
        class="ak-omni-trigger"
        type="button"
        :aria-label="t('search.open')"
        @click="emit('open-search')"
      >
        <Search class="ak-ico" :size="18" aria-hidden="true" />
        <span>{{ t("search.label") }}</span>
        <span class="ak-kbd">shift + s</span>
      </button>
    </div>

    <div class="ak-topbar-end">
      <a
        class="ak-btn is-ghost is-sm hide-sm"
        href="/docs"
        target="_blank"
        rel="noreferrer noopener"
      >
        {{ t("topbar.apiDocs") }}
      </a>
      <a
        class="ak-btn is-ghost is-sm hide-sm"
        href="https://komo.do/docs/intro"
        target="_blank"
        rel="noreferrer noopener"
      >
        {{ t("topbar.docs") }}
      </a>
      <a
        v-if="version"
        class="ak-btn is-ghost is-sm hide-sm ak-mono"
        href="https://github.com/moghtech/komodo/releases"
        target="_blank"
        rel="noreferrer noopener"
        :title="t('topbar.versionTitle', { version })"
      >
        v{{ version }}
      </a>

      <button
        class="ak-icon-btn hide-sm"
        type="button"
        :aria-label="t('shortcuts.title')"
        :title="t('shortcuts.title')"
        @click="emit('open-shortcuts')"
      >
        <HelpCircle class="ak-ico" :size="20" aria-hidden="true" />
      </button>

      <WebsocketStatus />
      <TopbarAlerts />
      <TopbarUpdates />

      <LocaleThemeControls compact />
      <UserDropdown />
    </div>
  </header>
</template>

<style scoped>
@media (max-width: 767px) {
  .ak-topbar {
    flex-basis: auto;
    flex-wrap: wrap;
    gap: 8px;
  }

  .ak-topbar-end {
    max-width: 100%;
    flex-wrap: wrap;
  }

  .hide-sm {
    display: none;
  }
}
</style>
