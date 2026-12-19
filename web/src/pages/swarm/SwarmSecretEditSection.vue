<script setup lang="ts">
/**
 * Rotate a Swarm Secret (`RotateSwarmSecret`).
 *
 * Mirrors `komodo-main/ui/src/pages/swarm/secret/edit.tsx`:
 *  - the current secret cannot be read back, so the editor starts empty
 *  - the draft is memory-only (`ref`, never browser storage) and any draft
 *    persisted by earlier versions is removed
 *  - Rotate keeps the new value until the Update finishes (Core updates every
 *    service using the secret), then clears it
 *  - the Reset button discards the draft
 */
import { computed, onMounted, ref } from "vue";
import { History, Save } from "lucide-vue-next";
import { useExecute, usePermissions, useRead, waitForUpdate, requestErrorMessage } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { useI18n } from "@/i18n";
import { Button, CodeEditor, ConfirmModal, StatusBadge } from "@/ui";
import { findSwarmSecret } from "@/resources/swarm/swarm-lookups";

const props = defineProps<{
  swarm: string;
  secret: string;
}>();

const { t } = useI18n();
const permissions = usePermissions({ type: "Swarm", id: props.swarm });
const canExecute = computed(() => permissions.value.canExecute);

const secrets = useRead("ListSwarmSecrets", () => ({ swarm: props.swarm }));
const secretItem = computed(() => findSwarmSecret(secrets.data.value, props.secret));
const name = computed(() => secretItem.value?.Name);
const hasDriver = computed(() => !!secretItem.value?.Driver);

/** Memory-only: an unsaved secret must never be written to browser storage. */
const edit = ref<string | undefined>(undefined);
const rotating = ref(false);
const confirmOpen = ref(false);

// Remove any draft persisted by earlier versions.
onMounted(() => {
  try {
    localStorage.removeItem(`swarm-${props.swarm}-secret-${props.secret}-edit-v2`);
  } catch {
    // Storage may be unavailable.
  }
});

const dirty = computed(() => edit.value !== undefined);

const language = computed(() => {
  const lower = (name.value ?? "").toLowerCase();
  if (lower.endsWith(".json")) return "json";
  if (lower.endsWith(".pem") || lower.endsWith(".key") || lower.endsWith(".crt")) return "plaintext";
  return "plaintext";
});

const { mutateAsync: rotateSecret } = useExecute("RotateSwarmSecret");

async function onRotate() {
  if (!name.value || edit.value === undefined) return;
  const rotated = edit.value;
  let update;
  try {
    update = await rotateSecret({ swarm: props.swarm, secret: name.value, data: rotated });
  } catch {
    // The execute call surfaces the Core error.
    return;
  }
  void toast(t("swarm.secret.rotating"));
  rotating.value = true;
  try {
    const done = await waitForUpdate(update);
    if (done.success) {
      void toast(t("swarm.secret.rotated"), "success");
      // Only clear if the draft has not been edited again meanwhile.
      if (edit.value === rotated) edit.value = undefined;
    } else {
      void toast(t("swarm.secret.rotateFailed"), "error");
    }
  } catch (e) {
    void toast(t("swarm.secret.rotateFollowFailed", { error: requestErrorMessage(e) }), "error");
  } finally {
    rotating.value = false;
  }
}

const errorText = computed(() => {
  if (secrets.error.value) return t("swarm.errors.listSecrets");
  if (!name.value && !secrets.isPending.value) {
    return t("swarm.errors.secretNotFound", { name: props.secret });
  }
  return undefined;
});
</script>

<template>
  <section class="secret-edit">
    <header class="secret-edit__head">
      <div class="secret-edit__title">
        <h3>{{ t("swarm.secret.rotateTitle") }}</h3>
        <StatusBadge v-if="dirty" :label="t('common.unsavedChanges')" tone="warning" />
      </div>
      <div v-if="canExecute" class="secret-edit__actions">
        <Button v-if="dirty" variant="ghost" size="sm" @click="edit = undefined">
          <History :size="15" />
          {{ t("common.reset") }}
        </Button>
        <ConfirmModal
          v-model:open="confirmOpen"
          :title="t('swarm.secret.rotateConfirmTitle', { name: name ?? secret })"
          :confirm-label="t('swarm.secret.rotate')"
          :confirm-name="name ?? secret"
          danger
          :loading="rotating"
          @confirm="onRotate"
        >
          <p>{{ t("swarm.secret.rotateDescription") }}</p>
        </ConfirmModal>
        <Button variant="primary" size="sm" :disabled="!dirty || rotating" @click="confirmOpen = true">
          <Save :size="15" />
          {{ t("swarm.secret.rotate") }}
        </Button>
      </div>
    </header>

    <p v-if="errorText" class="secret-edit__error">{{ errorText }}</p>
    <template v-else>
      <p class="secret-edit__note">
        {{ hasDriver ? t("swarm.secret.driverNote") : t("swarm.secret.currentHidden") }}
      </p>
      <CodeEditor
        :model-value="edit ?? ''"
        :language="language"
        :read-only="!canExecute"
        @update:model-value="edit = $event"
      />
    </template>
  </section>
</template>

<style scoped>
.secret-edit {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.secret-edit__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.secret-edit__title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.secret-edit__title h3 {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 650;
  color: var(--text);
}
.secret-edit__actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.secret-edit__note {
  margin: 0;
  font-size: 0.86rem;
  color: var(--muted);
  line-height: 1.5;
}
.secret-edit__error {
  margin: 0;
  color: var(--danger);
  font-size: 0.9rem;
}
</style>
