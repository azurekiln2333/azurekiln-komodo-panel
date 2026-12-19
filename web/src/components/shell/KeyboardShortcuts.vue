<script setup lang="ts">
/**
 * Global keyboard shortcuts + the cheatsheet modal that documents them.
 *
 * Bindings match Komodo so muscle memory carries over:
 *   Shift+H/G/Z/D/B/R/P/X/E/V  -> navigate
 *   Shift+S                    -> omni search (handled by AppShell)
 *   Shift+N                    -> new resource (the page listens)
 *   Shift+T / Shift+C          -> add / clear filter tag (TagsFilter listens)
 *   Meta+Enter                 -> save (handled by ConfigLayout)
 *
 * The listener ignores keystrokes typed into an input, textarea, select or
 * contenteditable so "Shift+H" inside a search box is just typing an "H", and
 * it stands down while a modal is open.
 */
import { computed, onBeforeUnmount, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "@/i18n";

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ (e: "update:open", value: boolean): void }>();

const { t } = useI18n();
const router = useRouter();

const shortcuts = computed(() => [
  { keys: ["Meta", "Enter"], label: t("shortcuts.save") },
  { keys: ["Shift", "N"], label: t("shortcuts.new") },
  { keys: ["Shift", "S"], label: t("shortcuts.search") },
  { keys: ["Shift", "T"], label: t("shortcuts.filterTag") },
  { keys: ["Shift", "C"], label: t("shortcuts.clearFilterTags") },
  { keys: ["Shift", "H"], label: t("shortcuts.home") },
  { keys: ["Shift", "G"], label: t("shortcuts.servers") },
  { keys: ["Shift", "Z"], label: t("shortcuts.stacks") },
  { keys: ["Shift", "D"], label: t("shortcuts.deployments") },
  { keys: ["Shift", "B"], label: t("shortcuts.builds") },
  { keys: ["Shift", "R"], label: t("shortcuts.repos") },
  { keys: ["Shift", "P"], label: t("shortcuts.procedures") },
  { keys: ["Shift", "X"], label: t("shortcuts.terminals") },
  { keys: ["Shift", "E"], label: t("shortcuts.schedules") },
  { keys: ["Shift", "V"], label: t("shortcuts.variables") },
]);

/** Routes keyed by the letter pressed with Shift. */
const NAV_KEYS: Record<string, string> = {
  H: "/",
  G: "/servers",
  Z: "/stacks",
  D: "/deployments",
  B: "/builds",
  R: "/repos",
  P: "/procedures",
  X: "/terminals",
  E: "/schedules",
  V: "/settings?view=Variables",
};

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

function onKeydown(event: KeyboardEvent) {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (document.querySelector(".modal-backdrop") || document.querySelector(".omni-backdrop")) {
    return;
  }

  // "?" toggles the cheatsheet; it does not need Shift held semantically.
  if (event.key === "?" && !isTypingTarget(event.target)) {
    event.preventDefault();
    emit("update:open", !props.open);
    return;
  }

  if (!event.shiftKey) return;
  if (isTypingTarget(event.target)) return;

  const route = NAV_KEYS[event.key.toUpperCase()];
  if (!route) return;
  event.preventDefault();
  router.push(route);
}

onMounted(() => document.addEventListener("keydown", onKeydown));
onBeforeUnmount(() => document.removeEventListener("keydown", onKeydown));
</script>

<template>
  <Teleport to="body">
    <Transition name="modal-pop">
      <div v-if="open" class="modal-backdrop" @click.self="emit('update:open', false)">
        <section
          class="modal wide"
          role="dialog"
          aria-modal="true"
          :aria-label="t('shortcuts.title')"
        >
          <header class="modal-head">
            <div class="grow">
              <h2>{{ t("shortcuts.title") }}</h2>
              <p>{{ t("shortcuts.subtitle") }}</p>
            </div>
            <button
              class="icon-btn"
              type="button"
              :aria-label="t('common.close')"
              @click="emit('update:open', false)"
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
          </header>

          <div class="modal-body">
            <div class="shortcut-grid">
              <div v-for="item in shortcuts" :key="item.label" class="shortcut-row">
                <span class="shortcut-label">{{ item.label }}</span>
                <span class="shortcut-keys">
                  <span v-for="key in item.keys" :key="key" class="kbd">{{ key }}</span>
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.shortcut-grid {
  display: grid;
  gap: 4px;
}

.shortcut-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 0;
  border-bottom: 1px solid var(--border);
}

.shortcut-row:last-child {
  border-bottom: 0;
}

.shortcut-label {
  color: var(--text-2);
  font-size: 13px;
  font-weight: 550;
}

.shortcut-keys {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
</style>
