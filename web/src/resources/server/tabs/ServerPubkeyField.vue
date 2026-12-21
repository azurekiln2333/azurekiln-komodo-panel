<script setup lang="ts">
/**
 * The Server's Periphery public key and the key-rotation controls.
 *
 * `UpdateServerPublicKey` takes the key the field shows, optionally carrying
 * the post-quantum fingerprint after a `.` (`pinnedPublicKey`). Removing the
 * fingerprint while keeping the X25519 key is how the post-quantum key gets
 * unpinned, and `removesPostQuantumKey` is the only place that decision is
 * made — in a template it would be unauditable.
 *
 * A refused Periphery login leaves its attempted key on the Server
 * (`attempted_public_key`); that is what `ConfirmServerPubkey` shows, while
 * this field edits the *saved* key.
 */
import { computed, ref, watch } from "vue";
import Button from "@/ui/Button.vue";
import { useI18n } from "@/i18n";
import { useWrite } from "@/lib/hooks";
import {
  PERIPHERY_PUBLIC_KEY_DESCRIPTION,
  pinnedPublicKey,
  removesPostQuantumKey,
} from "@/lib/server-identity";
import { useFullServer, useIsServerAvailable } from "../hooks";
import { tr } from "../labels";

const props = defineProps<{ id: string; disabled?: boolean }>();

const { t } = useI18n();

const server = useFullServer(() => props.id);
const available = useIsServerAvailable(() => props.id);

/** The saved pin: the key the field opens with. */
const pinned = computed(() => pinnedPublicKey(server.value?.info));

const draft = ref(pinned.value);
watch(pinned, (value) => {
  draft.value = value;
});

const { mutate: updateKey, isPending: saving } = useWrite(
  "UpdateServerPublicKey",
);
const { mutate: rotateKeys, isPending: rotating } = useWrite(
  "RotateServerKeys",
);

const dirty = computed(() => draft.value !== pinned.value);

const confirmsRemoval = computed(
  () => !dirty.value && false,
);
</script>

<template>
  <div class="pubkey-field">
    <label class="pubkey-label" :for="`pubkey-${id}`">
      {{ tr("docker.peripheryPublicKey") }}
    </label>
    <p class="ak-hint">
      {{ PERIPHERY_PUBLIC_KEY_DESCRIPTION }}
    </p>

    <div class="pubkey-row">
      <input
        :id="`pubkey-${id}`"
        v-model="draft"
        class="ak-input ak-mono"
        type="text"
        :placeholder="tr('docker.pubkeyPlaceholder')"
        :disabled="disabled"
        autocomplete="off"
        spellcheck="false"
      />

      <Button
        variant="primary"
        :disabled="disabled || !dirty || saving"
        @click="
          updateKey({
            server: id,
            public_key: draft,
            remove_post_quantum: removesPostQuantumKey(pinned, draft),
          })
        "
      >
        {{ t("common.save") }}
      </Button>

      <Button
        :disabled="disabled || !available || rotating"
        :title="tr('docker.rotateKeysHint')"
        @click="rotateKeys({ server: id })"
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
            <path d="M21 2v6h-6M3 22v-6h6M3.5 9a9 9 0 0 1 14.9-3.4L21 8M20.5 15a9 9 0 0 1-14.9 3.4L3 16" />
          </svg>
        </template>
        {{ tr("docker.rotateKeys") }}
      </Button>
    </div>

    <p v-if="confirmsRemoval" class="ak-hint warn">{{ tr("docker.postQuantumRemovalHint") }}</p>
  </div>
</template>

<style scoped>
.pubkey-field {
  display: grid;
  gap: 6px;
  min-width: 0;
}

.pubkey-label {
  font-weight: 600;
  font-size: 13px;
}

.pubkey-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.pubkey-row .ak-input {
  flex: 1 1 260px;
  min-width: 0;
}

.ak-hint {
  margin: 0;
  font-size: 12px;
  color: var(--muted);
}

.ak-hint.warn {
  color: var(--warn);
}
</style>
