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
import { isRef } from "vue";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import { Loader2 } from "@/ui/ak-icons";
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

    <label v-if="confirmName" class="ak-field">
      <span class="ak-hint">
        {{ t("common.confirmNameHint", { name: confirmName }) }}
      </span>
      <input
        v-model="typed"
        class="ak-input ak-mono"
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
      <button
        class="ak-btn is-secondary"
        type="button"
        :disabled="loading"
        @click="close"
      >
        {{ t("common.cancel") }}
      </button>
      <button
        class="ak-btn"
        :class="danger ? 'is-danger' : 'is-primary'"
        type="button"
        :disabled="!canConfirm"
        @click="confirm"
      >
        <Loader2 v-if="loading" class="ak-spin" :size="16" aria-hidden="true" />
        {{ resolvedConfirmLabel }}
      </button>
    </template>
  </Modal>
</template>
