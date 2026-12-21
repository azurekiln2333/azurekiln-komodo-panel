<script setup lang="ts">
/**
 * Accessible modal dialog.
 *
 * Ported behaviour from the reference `BaseModal.vue`:
 *  - teleports to <body> so a modal inside a `transform`ed or `overflow`
 *    clipped ancestor still covers the viewport;
 *  - only the *topmost* backdrop responds to Escape / backdrop clicks, so a
 *    confirm dialog opened from inside a form closes alone;
 *  - focus moves into the dialog on open (honouring `autofocus` first) and
 *    returns to the opener on close when it is still in the document;
 *  - Tab is trapped within the dialog's visible focusable controls.
 *
 * Markup and motion come from `@azurekiln/webui`: `.ak-modal-backdrop`,
 * `.ak-modal`, and the `ak-modal-pop` transition.
 */
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useI18n } from "@/i18n";
import { X } from "./ak-icons";
import IconBtn from "./IconBtn.vue";

const props = withDefaults(
  defineProps<{
    open: boolean;
    title?: string;
    subtitle?: string;
    /** 420px instead of the default 560px. */
    narrow?: boolean;
    wide?: boolean;
    xwide?: boolean;
    /** Show the header close button and allow Escape/backdrop close. */
    dismissible?: boolean;
    closeOnBackdrop?: boolean;
    /** Hide the header entirely (full-bleed content). */
    hideHeader?: boolean;
  }>(),
  {
    open: false,
    dismissible: true,
    closeOnBackdrop: true,
    hideHeader: false,
  },
);

const emit = defineEmits<{
  (e: "update:open", value: boolean): void;
  (e: "close"): void;
}>();

const { t } = useI18n();

const backdrop = ref<HTMLElement | null>(null);
const dialog = ref<HTMLElement | null>(null);
let pressedBackdrop = false;
let opener: Element | null = null;

function isTopmost(): boolean {
  const backdrops = document.querySelectorAll(".ak-modal-backdrop");
  return backdrops[backdrops.length - 1] === backdrop.value;
}

function focusableControls(): HTMLElement[] {
  if (!dialog.value) return [];
  return Array.from(
    dialog.value.querySelectorAll<HTMLElement>(
      "button, a[href], input, select, textarea, summary, [tabindex], [contenteditable='true']",
    ),
  ).filter(
    (el) =>
      el.tabIndex >= 0 &&
      !el.matches(":disabled") &&
      !el.closest("[inert]") &&
      el.getClientRects().length > 0,
  );
}

function close() {
  emit("update:open", false);
  emit("close");
}

function onDown(event: PointerEvent) {
  pressedBackdrop = isTopmost() && event.target === backdrop.value;
}

function onBackdropClick(event: MouseEvent) {
  if (
    pressedBackdrop &&
    isTopmost() &&
    event.target === backdrop.value &&
    props.dismissible &&
    props.closeOnBackdrop
  ) {
    close();
  }
  pressedBackdrop = false;
}

function onKey(event: KeyboardEvent) {
  if (event.defaultPrevented || !isTopmost()) return;

  if (event.key === "Escape") {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (props.dismissible) close();
    return;
  }

  if (event.key !== "Tab" || !dialog.value) return;

  const controls = focusableControls();
  const first = controls[0];
  const last = controls[controls.length - 1];
  const active = document.activeElement;

  if (!first) {
    event.preventDefault();
    dialog.value.focus({ preventScroll: true });
  } else if (
    !controls.includes(active as HTMLElement) ||
    (event.shiftKey ? active === first : active === last)
  ) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus({ preventScroll: true });
  }
}

function focusDialog() {
  nextTick(() => {
    if (!props.open || !isTopmost()) return;
    const controls = focusableControls();
    const autofocus = controls.find((el) => el.hasAttribute("autofocus"));
    const target =
      autofocus ||
      (dialog.value?.contains(document.activeElement) ? null : controls[0]) ||
      dialog.value;
    target?.focus({ preventScroll: true });
  });
}

watch(
  () => props.open,
  (open) => {
    if (open) {
      opener = document.activeElement;
      document.addEventListener("keydown", onKey, true);
      focusDialog();
    } else {
      document.removeEventListener("keydown", onKey, true);
      const previous = opener;
      opener = null;
      nextTick(() => {
        if (
          !(previous instanceof HTMLElement) ||
          !previous.isConnected ||
          previous.matches(":disabled") ||
          previous.closest("[inert]")
        ) {
          return;
        }
        const backdrops = document.querySelectorAll(".ak-modal-backdrop");
        const top = backdrops[backdrops.length - 1];
        // Never move focus behind a replacement dialog.
        if (!top || top.contains(previous)) previous.focus({ preventScroll: true });
      });
    }
  },
);

onMounted(() => {
  if (props.open) {
    opener = document.activeElement;
    document.addEventListener("keydown", onKey, true);
    focusDialog();
  }
});

onBeforeUnmount(() => {
  document.removeEventListener("keydown", onKey, true);
});
</script>

<template>
  <Teleport to="body">
    <Transition name="ak-modal-pop">
      <div
        v-if="open"
        ref="backdrop"
        class="ak-modal-backdrop"
        @pointerdown="onDown"
        @click="onBackdropClick"
      >
        <section
          ref="dialog"
          class="ak-modal"
          :class="{ 'is-sm': narrow, 'is-lg': wide, 'is-xl': xwide }"
          role="dialog"
          aria-modal="true"
          :aria-label="title || undefined"
          tabindex="-1"
        >
          <header v-if="!hideHeader" class="ak-modal-head">
            <div class="ak-modal-titles">
              <h2 class="ak-modal-title">{{ title }}</h2>
              <p v-if="subtitle" class="ak-modal-subtitle">{{ subtitle }}</p>
            </div>
            <IconBtn
              v-if="dismissible"
              :label="t('common.close')"
              @click="close"
            >
              <X :size="16" aria-hidden="true" />
            </IconBtn>
          </header>

          <div class="ak-modal-body">
            <slot />
          </div>

          <footer v-if="$slots.footer" class="ak-modal-foot">
            <slot name="footer" />
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>
