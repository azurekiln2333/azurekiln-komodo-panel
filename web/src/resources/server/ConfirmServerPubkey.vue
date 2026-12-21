<script setup lang="ts">
/**
 * A refused Periphery login left its attempted public key on the Server.
 * This confirms it, replacing the saved key — the only way to re-admit a
 * Periphery whose key outranks the one Core pinned.
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { usePermissions, useWrite } from "@/lib/hooks";
import { attemptedKeyNote, removesPostQuantumKey } from "@/lib/server-identity";
import { toast } from "@/lib/toast";
import Button from "@/ui/Button.vue";
import ConfirmModal from "@/ui/ConfirmModal.vue";
import { useServer } from "./hooks";
import { tr } from "./labels";

const props = defineProps<{ id: string }>();

const { t } = useI18n();

const server = useServer(() => props.id);
const permissions = usePermissions({ type: "Server", id: props.id });
const canWrite = computed(() => permissions.value.canWrite);

/**
 * The key the dialog was opened on. More refusals can arrive while it is
 * open; the dialog keeps showing the key the user actually read, and
 * confirms that one.
 */
const shown = ref<string | undefined>(undefined);

const { mutate, isPending } = useWrite("UpdateServerPublicKey", {
  onSuccess: () => {
    toast(tr("docker.pubkeyConfirmed"), "success");
  },
});

const attempted = computed(() => server.value?.info.attempted_public_key);

const open = computed({
  get: () => shown.value !== undefined,
  set: (value: boolean) => {
    if (!value) shown.value = undefined;
  },
});

const note = computed(
  () => attemptedKeyNote(server.value?.info.public_key, shown.value),
);

function openDialog() {
  shown.value = attempted.value;
}

function confirm() {
  const key = shown.value;
  if (!key) return;
  mutate({
    server: props.id,
    public_key: key,
    remove_post_quantum: removesPostQuantumKey(
      server.value?.info.public_key,
      key,
    ),
  });
  shown.value = undefined;
}
</script>

<template>
  <Button
    v-if="attempted"
    variant="danger"
    :disabled="!canWrite"
    :title="tr('docker.invalidPubkeyHint')"
    @click="openDialog"
  >
    <template #icon-left>
      <svg
        class="ak-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="m9 9 6 6m0-6-6 6" />
      </svg>
    </template>
    {{ tr("docker.invalidPubkey") }}
  </Button>

  <ConfirmModal
    v-model:open="open"
    :title="tr('docker.confirmPubkeyTitle')"
    :confirm-label="t('common.confirm')"
    :loading="isPending"
    danger
    @confirm="confirm"
  >
    <p>{{ tr("docker.confirmPubkeyBody", { server: server?.name ?? id }) }}</p>
    <p class="ak-label">{{ tr("docker.attemptedKey") }}</p>
    <p class="ak-mono key">{{ shown }}</p>
    <p v-if="note" class="note">{{ note }}</p>
  </ConfirmModal>
</template>

<style scoped>
.ak-label {
  margin: 12px 0 2px;
  color: var(--muted);
  font-size: 12px;
}

.key {
  margin: 0;
  overflow-wrap: anywhere;
  font-size: 12px;
}

.note {
  margin: 10px 0 0;
  color: var(--warn);
  font-size: 12px;
}
</style>
