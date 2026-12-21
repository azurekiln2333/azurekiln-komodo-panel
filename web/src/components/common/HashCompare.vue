<script setup lang="ts">
/**
 * Commit hash comparison: the hash currently deployed/built vs the latest one
 * available.
 *
 * Compares the first 8 characters only, since that is the shorthand every Git
 * provider shows and what Komodo stores in `last_hash`. An out-of-date pair
 * turns the trigger amber and expands a popover with both messages — this is
 * how "should I deploy?" is answered at a glance.
 */
import { computed, onBeforeUnmount, ref } from "vue";
import { useI18n } from "@/i18n";

const props = withDefaults(
  defineProps<{
    lastHash?: string;
    lastMessage?: string;
    /** Label for the deployed hash; "last" in Komodo. */
    lastLabel?: string;
    latestHash?: string;
    latestMessage?: string;
  }>(),
  { lastLabel: "last" },
);

const { t } = useI18n();

const open = ref(false);
const root = ref<HTMLElement | null>(null);

const short = (hash: string | undefined) => (hash ? hash.slice(0, 8) : "—");

const outOfDate = computed(
  () => !!props.lastHash && props.lastHash.slice(0, 8) !== props.latestHash?.slice(0, 8),
);

const triggerText = computed(() =>
  props.lastHash
    ? `${props.lastLabel}: ${short(props.lastHash)}`
    : `${t("hash.latest")}: ${short(props.latestHash)}`,
);

function onDocPointerDown(event: PointerEvent) {
  if (!root.value?.contains(event.target as Node)) open.value = false;
}

function onKey(event: KeyboardEvent) {
  if (event.key === "Escape") open.value = false;
}

function toggle() {
  open.value = !open.value;
  if (open.value) {
    document.addEventListener("pointerdown", onDocPointerDown);
    document.addEventListener("keydown", onKey);
  } else {
    document.removeEventListener("pointerdown", onDocPointerDown);
    document.removeEventListener("keydown", onKey);
  }
}

onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", onDocPointerDown);
  document.removeEventListener("keydown", onKey);
});
</script>

<template>
  <span ref="root" class="hash-compare">
    <button
      class="ak-btn is-sm is-ghost hash-compare-trigger"
      :class="{ 'is-outdated': outOfDate }"
      type="button"
      :aria-expanded="open"
      @click="toggle"
    >
      <span class="ak-mono">{{ triggerText }}</span>
      <svg
        v-if="outOfDate"
        class="icon ak-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M12 19V5m0 0-5 5m5-5 5 5" />
      </svg>
    </button>

    <Transition name="ak-dropdown-pop">
      <div v-if="open" class="ak-menu hash-compare-pop">
        <div class="hash-row">
          <span class="ak-badge is-primary is-sm">{{ lastLabel }}</span>
          <code class="ak-small ak-muted">{{ lastHash ?? "—" }}</code>
        </div>
        <pre>{{ lastMessage || latestMessage || t("hash.noMessage") }}</pre>

        <template v-if="outOfDate">
          <div class="hash-row">
            <span class="ak-badge is-warning is-sm">{{ t("hash.latest") }}</span>
            <code class="ak-small ak-muted">{{ latestHash ?? "—" }}</code>
          </div>
          <pre>{{ latestMessage || t("hash.noMessage") }}</pre>
        </template>
      </div>
    </Transition>
  </span>
</template>

<style scoped>
.hash-compare {
  position: relative;
  display: inline-flex;
  min-width: 0;
}

.hash-compare-trigger {
  max-width: 100%;
  color: var(--ak-muted);
}

.hash-compare-trigger.is-outdated {
  color: var(--ak-warning);
}

.hash-compare-pop {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 30;
  width: min(360px, 92vw);
  padding: 12px;
  border: 1px solid var(--ak-border-strong);
  border-radius: var(--ak-radius-md);
  background: var(--ak-surface);
  box-shadow: var(--ak-shadow-pop);
}

.hash-compare-pop pre {
  margin: 0 0 8px;
  color: var(--ak-ink-2);
  font-family: var(--ak-font-mono);
  font-size: var(--ak-fs-xs);
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.hash-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  min-width: 0;
}

.hash-compare-pop pre + .hash-row {
  margin-top: 10px;
}
</style>
