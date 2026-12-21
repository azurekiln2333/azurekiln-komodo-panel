<script setup lang="ts">
/**
 * Anchored dropdown menu with `<Transition name="ak-dropdown-pop">`.
 *
 * Styling comes from `@azurekiln/webui`: `.ak-menu-wrap`, `.ak-menu`,
 * `.ak-menu-item` and `.ak-menu-divider`.
 *
 * Closes on outside pointer-down, Escape, or item activation; restores focus
 * to the trigger on Escape. `items` are declarative, but a default slot is
 * available for custom content. `left` flips the menu's anchor for triggers
 * near the right edge of a panel.
 */
import { nextTick, onBeforeUnmount, ref, watch } from "vue";
import { useI18n } from "@/i18n";

export interface DropdownItem {
  key: string;
  label: string;
  /** Renders in the danger hue. */
  danger?: boolean;
  disabled?: boolean;
  /** Draw a separator above this item. */
  separated?: boolean;
  /** Short right-aligned hint (e.g. a keyboard shortcut). */
  hint?: string;
}

const props = withDefaults(
  defineProps<{
    items?: DropdownItem[];
    /** Anchor the menu to the trigger's left edge instead of its right. */
    left?: boolean;
    disabled?: boolean;
    /** Accessible label for the trigger. */
    ariaLabel?: string;
    /** Keep the menu open after an item is chosen (multi-toggle). */
    keepOpen?: boolean;
  }>(),
  { left: false, disabled: false, keepOpen: false },
);

const emit = defineEmits<{
  (e: "select", key: string): void;
  (e: "open", value: boolean): void;
}>();

const { t } = useI18n();

const open = ref(false);
const wrap = ref<HTMLElement | null>(null);
const trigger = ref<HTMLElement | null>(null);

function close(restoreFocus = false) {
  open.value = false;
  emit("open", false);
  if (restoreFocus) {
    nextTick(() => trigger.value?.focus({ preventScroll: true }));
  }
}

function toggle() {
  if (props.disabled) return;
  open.value = !open.value;
  emit("open", open.value);
}

function choose(item: DropdownItem) {
  if (item.disabled) return;
  emit("select", item.key);
  if (!props.keepOpen) close();
}

function onDocPointerDown(event: PointerEvent) {
  if (!wrap.value?.contains(event.target as Node)) close();
}

function onKey(event: KeyboardEvent) {
  if (event.key === "Escape") {
    event.preventDefault();
    close(true);
  }
}

watch(open, (isOpen) => {
  if (isOpen) {
    document.addEventListener("pointerdown", onDocPointerDown);
    document.addEventListener("keydown", onKey);
  } else {
    document.removeEventListener("pointerdown", onDocPointerDown);
    document.removeEventListener("keydown", onKey);
  }
});

onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", onDocPointerDown);
  document.removeEventListener("keydown", onKey);
});

defineExpose({ open, close, toggle });
</script>

<template>
  <div ref="wrap" class="ak-menu-wrap">
    <span ref="trigger" class="ak-menu-trigger">
      <slot
        name="trigger"
        :open="open"
        :toggle="toggle"
      >
        <button
          class="ak-btn is-secondary"
          type="button"
          :disabled="disabled"
          :aria-haspopup="true"
          :aria-expanded="open"
          :aria-label="ariaLabel ?? t('common.menu')"
          @click="toggle"
        >
          <slot name="trigger-content">{{ ariaLabel ?? t("common.menu") }}</slot>
        </button>
      </slot>
    </span>

    <Transition name="ak-dropdown-pop">
      <div
        v-if="open"
        class="ak-menu"
        :class="{ 'is-left': left }"
        role="menu"
        @keydown.esc="close(true)"
      >
        <slot :close="close" :open="open" />

        <template v-if="items?.length">
          <template v-for="item in items" :key="item.key">
            <hr v-if="item.separated" class="ak-menu-divider" />
            <button
              class="ak-menu-item"
              :class="{ 'is-danger': item.danger }"
              type="button"
              role="menuitem"
              :disabled="item.disabled"
              @click="choose(item)"
            >
              <slot name="item-icon" :item="item" />
              <span class="ak-grow">{{ item.label }}</span>
              <span v-if="item.hint" class="ak-kbd">{{ item.hint }}</span>
            </button>
          </template>
        </template>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.ak-menu-trigger {
  display: inline-flex;
  min-width: 0;
}
</style>
