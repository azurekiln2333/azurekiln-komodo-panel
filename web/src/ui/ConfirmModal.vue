<script setup lang="ts">
/**
 * Confirmation dialog for destructive writes.
 *
 * Komodo lets an operator opt out of the confirmation step entirely
 * (`GetCoreInfo.disable_confirm_dialog`). With `honorCoreDisable` (the
 * default) the dialog skips itself and emits `confirm` straight away, so the
 * parent renders one `<ConfirmModal>` and never repeats the check.
 *
 * With `confirmName` the operator must retype the resource name, matching
 * Komodo's "type the name to delete" guard; the confirm button stays
 * disabled until it matches, and the Core opt-out is ignored because typing
 * the name *is* the confirmation.
 */
import { computed, ref, watch } from "vue";
import { isRef } from "vue";import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import Modal from "./Modal.vue";

const props = withDefaults(
  defineProps<{
    open: boolean;
    title: string;
    /** Body copy; a slot with the same name overrides it. */
    message?: string;
    confirmLabel?: string;
    /** Renders the confirm action in the danger style. */
    danger?: boolean;
    /** In-flight flag: disables both buttons. */
    loading?: boolean;
    /** When set, the operator must type this exact name to confirm. */
    confirmName?: string;
    /** Skips the dialog when Core's `disable_confirm_dialog` is on. */
    honorCoreDisable?: boolean;
  }>(),
  {
    danger: true,
    loading: false,
    honorCoreDisable: true,
  },
);

const emit = defineEmits<{
  (e: "update:open", value: boolean): void;
  (e: "confirm"): void;
  (e: "cancel"): void;
}>();

const { t } = useI18n();

interface CoreInfoLookup {
  disable_confirm_dialog?: boolean;
}

/*
 * `useRead` may hand back a ref or a plain value depending on how the caller
 * composed it; unwrap reads both without pinning this component to one shape.
 */
const coreInfoQuery = useRead("GetCoreInfo", {}, {
  retry: () => false,
}) as unknown as {
  data?: unknown;
};
const coreInfo = computed<CoreInfoLookup | undefined>(() => {
  const raw = coreInfoQuery?.data;
  const value = isRef(raw) ? raw.value : raw;
  return value as CoreInfoLookup | undefined;
});

/** Core has been asked to skip confirmation for destructive actions. */
const skipConfirmation = computed(
  () =>
    props.honorCoreDisable &&
    !props.confirmName &&
    coreInfo.value?.disable_confirm_dialog === true,
);

const typed = ref("");

const canConfirm = computed(
  () =>
    !props.loading &&
    (!props.confirmName || typed.value.trim() === props.confirmName),
);

const resolvedConfirmLabel = computed(
  () =>
    props.confirmLabel ??
    (props.danger ? t("common.delete") : t("common.confirm")),
);

watch(
  () => props.open,
  (open) => {
    if (open) typed.value = "";
  },
);

/* Honour the Core opt-out: open the dialog and it resolves immediately. */
watch(
  [() => props.open, skipConfirmation],
  ([open, skip]) => {
    if (open && skip) confirm();
  },
  { immediate: true },
);

function close() {
  emit("update:open", false);
  emit("cancel");
}

function confirm() {
  if (!canConfirm.value) return;
  emit("update:open", false);
  emit("confirm");
}
</script>

<template>
  <Modal :open="open" :title="title" narrow @close="close">
    <slot>
      <p>{{ message }}</p>
    </slot>

    <label v-if="confirmName" class="field">
      <span class="hint">
        {{ t("common.confirmNameHint", { name: confirmName }) }}
      </span>
      <input
        v-model="typed"
        class="input mono"
        type="text"
        autocomplete="off"
        spellcheck="false"
        :placeholder="confirmName"
        :aria-label="t('common.confirmNameHint', { name: confirmName })"
        autofocus
        @keydown.enter.prevent="confirm"
      />
    </label>

    <template #footer>
      <button class="btn" type="button" :disabled="loading" @click="close">
        {{ t("common.cancel") }}
      </button>
      <button
        class="btn primary"
        :class="{ 'danger-solid': danger }"
        type="button"
        :disabled="!canConfirm"
        @click="confirm"
      >
        <svg
          v-if="loading"
          class="icon spin"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
        >
          <path d="M21 12a9 9 0 1 1-6.2-8.56" />
        </svg>
        {{ resolvedConfirmLabel }}
      </button>
    </template>
  </Modal>
</template>

<style scoped>
/* Destructive confirm keeps the primary weight but the danger hue. */
.danger-solid {
  background: var(--danger);
  border-color: var(--danger);
  color: #fff;
}

.danger-solid:hover:not(:disabled) {
  background: color-mix(in srgb, var(--danger) 85%, #000);
  border-color: color-mix(in srgb, var(--danger) 85%, #000);
}
</style>
