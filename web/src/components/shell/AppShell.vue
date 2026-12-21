<script setup lang="ts">
/**
 * Application shell.
 *
 * Owns every piece of layout state: sidebar collapse (desktop, persisted),
 * the mobile drawer (with focus trap + Escape + overlay), the omni-search and
 * shortcuts modals, and the route `<Transition name="route-fade" mode="out-in">`.
 *
 * The shell must not mount before the first auth check resolves: a logged-out
 * visitor would see an empty console flash before the redirect. `App.vue`
 * renders the neutral `.boot-screen` until then; this component only renders
 * once a session exists.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { useStoredBoolean } from "@/ui/reactivity";
import KeyboardShortcuts from "./KeyboardShortcuts.vue";
import OmniSearch from "./OmniSearch.vue";
import Sidebar from "./Sidebar.vue";
import Topbar from "./Topbar.vue";

/** The drawer element lives inside `<Sidebar>`; read it from the document. */
function drawerEl(): HTMLElement | null {
  return document.getElementById("app-sidebar");
}

/** The topbar toggle lives in `Topbar`; focus returns there after closing. */
function focusNavToggle() {
  document
    .querySelector<HTMLElement>(".ak-topbar .nav-toggle")
    ?.focus({ preventScroll: true });
}

const collapsed = useStoredBoolean("azurekiln.komodo.sidebarCollapsed", false);
const drawerOpen = ref(false);
const searchOpen = ref(false);
const shortcutsOpen = ref(false);

const media =
  typeof window !== "undefined"
    ? window.matchMedia("(max-width: 1023px)")
    : null;
const isMobile = ref(media?.matches ?? false);

function onMediaChange(event: MediaQueryListEvent) {
  const focusWasInSidebar = drawerEl()?.contains(document.activeElement) ?? false;
  isMobile.value = event.matches;
  closeDrawer(false);
  if (focusWasInSidebar) {
    nextTick(focusNavToggle);
  }
}

function toggleSidebar() {
  if (isMobile.value) {
    if (drawerOpen.value) closeDrawer();
    else openDrawer();
    return;
  }
  collapsed.value = !collapsed.value;
}

async function openDrawer() {
  drawerOpen.value = true;
  await nextTick();
  if (!drawerOpen.value) return;
  const el = drawerEl();
  const target =
    el?.querySelector<HTMLElement>(".ak-nav-item.is-active") ?? el;
  target?.focus({ preventScroll: true });
}

function closeDrawer(restoreFocus = true) {
  const wasOpen = drawerOpen.value;
  drawerOpen.value = false;
  if (wasOpen && restoreFocus) {
    nextTick(focusNavToggle);
  }
}

/** Escape closes, Tab cycles inside, while the drawer is modal on mobile. */
function onDrawerKey(event: KeyboardEvent) {
  if (!isMobile.value || !drawerOpen.value) return;
  const el = drawerEl();
  if (!el) return;
  if (document.querySelector(".ak-modal-backdrop")) return;

  if (event.key === "Escape") {
    event.preventDefault();
    event.stopImmediatePropagation();
    closeDrawer();
    return;
  }

  if (event.key !== "Tab") return;

  const controls = Array.from(
    el.querySelectorAll<HTMLElement>(
      "button, a[href], input, select, textarea, [tabindex]",
    ),
  ).filter(
    (node) =>
      node.tabIndex >= 0 &&
      !node.matches(":disabled") &&
      !node.closest("[inert]") &&
      node.getClientRects().length > 0,
  );

  const first = controls[0];
  const last = controls[controls.length - 1];
  const active = document.activeElement;

  if (!first) {
    event.preventDefault();
    el.focus({ preventScroll: true });
  } else if (
    !controls.includes(active as HTMLElement) ||
    (event.shiftKey ? active === first : active === last)
  ) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus({ preventScroll: true });
  }
}

/** `Shift+S` opens omni search from anywhere outside a text field. */
function onGlobalKey(event: KeyboardEvent) {
  if (!event.shiftKey || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key.toUpperCase() !== "S") return;
  const target = event.target;
  if (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  ) {
    return;
  }
  event.preventDefault();
  searchOpen.value = true;
}

onMounted(() => {
  media?.addEventListener("change", onMediaChange);
  document.addEventListener("keydown", onDrawerKey);
  document.addEventListener("keydown", onGlobalKey);
});

onBeforeUnmount(() => {
  media?.removeEventListener("change", onMediaChange);
  document.removeEventListener("keydown", onDrawerKey);
  document.removeEventListener("keydown", onGlobalKey);
});

const layoutClasses = computed(() => ({
  "is-collapsed": collapsed.value,
}));
</script>

<template>
  <div class="ak-app" :class="layoutClasses">
    <Topbar
      :collapsed="collapsed"
      :mobile="isMobile"
      :drawer-open="drawerOpen"
      @toggle-sidebar="toggleSidebar"
      @open-search="searchOpen = true"
      @open-shortcuts="shortcutsOpen = true"
    />

    <div class="ak-layout">
      <div
        v-if="isMobile"
        class="ak-nav-overlay"
        :class="{ 'is-visible': drawerOpen }"
        aria-hidden="true"
        @click="closeDrawer()"
      />

      <Sidebar
        :collapsed="collapsed"
        :mobile="isMobile"
        :open="drawerOpen"
        @navigate="closeDrawer(false)"
        @close="closeDrawer()"
      />

      <main class="ak-inset">
        <RouterView v-slot="{ Component, route: current }">
          <Transition name="ak-route-fade" mode="out-in">
            <div class="main-view ak-page">
              <component :is="Component" :key="current.path" />
            </div>
          </Transition>
        </RouterView>
      </main>
    </div>

    <OmniSearch v-model:open="searchOpen" />
    <KeyboardShortcuts v-model:open="shortcutsOpen" />

    <slot />
  </div>
</template>

<style scoped>
/* The routed page sits inside this wrapper, which is the direct child of
 * `.ak-inset`. `.ak-inset > *` in shell.css already sets `flex-shrink: 0` and
 * `min-width: 0`; these rules keep the routed view inside the column so a wide
 * table or chart scrolls inside its own card instead of stretching the shell. */
.main-view {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  min-width: 0;
  max-width: 100%;
}
</style>
