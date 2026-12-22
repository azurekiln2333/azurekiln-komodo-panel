<template>
  <button
    type="button"
    class="ak-btn is-primary"
    :disabled="loading"
    @click="open"
  >
    <slot />
  </button>

  <CfgModal v-model="isOpen" :title="title">
    <div class="confirm-body ak-stack-sm">
      <p class="ak-hint">
        {{ t("resources.common.confirmByName", { name: confirmText }) }}
      </p>
      <input
        ref="inputEl"
        v-model="typed"
        class="ak-input"
        :placeholder="confirmText"
        spellcheck="false"
        @keydown.enter.prevent="submit"
      />
      <p v-if="mismatch" class="confirm-body__error">
        {{ t("resources.common.nameMismatch") }}
      </p>
    </div>
    <template #footer>
      <button type="button" class="ak-btn is-ghost" @click="isOpen = false">
        {{ t("resources.common.cancel") }}
      </button>
      <button
        type="button"
        class="ak-btn is-primary"
        :disabled="mismatch || loading"
        @click="submit"
      >
        {{ t("resources.common.confirm") }}
      </button>
    </template>
  </CfgModal>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from "vue";
import CfgModal from "./CfgModal.vue";
import { useResourceT } from "./use-resource-t";

/**
 * Runs a destructive / long-running execution only after the user types
 * the resource name. Honours Core's `disable_confirm_dialog` through
 * `skipConfirm` so an admin who disabled the dialog is not prompted.
 */
const props = withDefaults(
  defineProps<{
    confirmText: string;
    title: string;
    loading?: boolean;
    skipConfirm?: boolean;
    disabled?: boolean;
  }>(),
  { loading: false, skipConfirm: false, disabled: false },
);

const emit = defineEmits<{ confirm: [] }>();
const t = useResourceT();

const isOpen = ref(false);
const typed = ref("");
const inputEl = ref<HTMLInputElement | null>(null);

const mismatch = computed(() => typed.value.trim() !== props.confirmText);

function open() {
  if (props.disabled) return;
  if (props.skipConfirm) {
    emit("confirm");
    return;
  }
  typed.value = "";
  isOpen.value = true;
  void nextTick(() => inputEl.value?.focus());
}

function submit() {
  if (mismatch.value) return;
  isOpen.value = false;
  emit("confirm");
}
</script>

<style scoped>
.confirm-body {
  min-width: 0;
}

.confirm-body__error {
  color: var(--ak-danger);
  font-size: var(--ak-fs-small);
  line-height: 1.5;
}
</style>
