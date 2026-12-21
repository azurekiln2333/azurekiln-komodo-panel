<script setup lang="ts">
/**
 * `CreateNetwork` — adds a docker network to a Server.
 *
 * Core's `CreateNetwork` takes only the name; the driver is always Docker's
 * default (`bridge`), so there is deliberately no driver picker here: it
 * would be a control that does nothing.
 */
import { computed, ref, watch } from "vue";
import Modal from "@/ui/Modal.vue";
import FormField from "@/ui/FormField.vue";
import { useI18n } from "@/i18n";
import { useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { tr } from "../../labels";

const props = defineProps<{ open: boolean; serverId: string }>();

const emit = defineEmits<{ (e: "update:open", value: boolean): void }>();

const { t } = useI18n();

const name = ref("");
const touched = ref(false);

const { mutate, isPending } = useWrite("CreateNetwork", {
  onSuccess: () => {
    toast(tr("docker.networkCreated", { name: name.value }), "success");
    emit("update:open", false);
  },
});

watch(
  () => props.open,
  (open) => {
    if (open) {
      name.value = "";
      touched.value = false;
    }
  },
);

const invalid = computed(
  () =>
    touched.value &&
    (!name.value.trim() || !/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(name.value)),
);

const error = computed(() =>
  invalid.value ? tr("docker.networkNameInvalid") : undefined,
);

const canSubmit = computed(() => !!name.value.trim() && !invalid.value);

function submit() {
  touched.value = true;
  if (!canSubmit.value) return;
  mutate({ server: props.serverId, name: name.value.trim() });
}
</script>

<template>
  <Modal
    :open="open"
    :title="tr('docker.createNetwork')"
    :subtitle="tr('docker.createNetworkSubtitle')"
    narrow
    @update:open="emit('update:open', $event)"
  >
    <FormField
      :label="t('common.name')"
      :hint="tr('docker.createNetworkNameHint')"
      :error="error"
      required
      :id="`new-network-${serverId}`"
    >
      <input
        :id="`new-network-${serverId}`"
        v-model="name"
        class="ak-input ak-mono"
        type="text"
        placeholder="my-network"
        autocomplete="off"
        spellcheck="false"
        autofocus
        @blur="touched = true"
        @keydown.enter.prevent="submit"
      />
    </FormField>

    <template #footer>
      <button
        class="ak-btn"
        type="button"
        :disabled="isPending"
        @click="emit('update:open', false)"
      >
        {{ t("common.cancel") }}
      </button>
      <button
        class="ak-btn is-primary"
        type="button"
        :disabled="isPending || !canSubmit"
        @click="submit"
      >
        <svg
          v-if="isPending"
          class="ak-icon ak-spin"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <path d="M21 12a9 9 0 1 1-6.2-8.56" />
        </svg>
        {{ t("common.create") }}
      </button>
    </template>
  </Modal>
</template>
