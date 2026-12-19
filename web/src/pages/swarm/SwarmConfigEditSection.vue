<script setup lang="ts">
/**
 * Rotate a Swarm Config (`InspectSwarmConfig` -> edit -> `RotateSwarmConfig`).
 *
 * Mirrors `komodo-main/ui/src/pages/swarm/config/edit.tsx`:
 *  - the current data comes from `InspectSwarmConfig` (base64 `Spec.Data`)
 *  - the draft is persisted per Swarm + config (`useLocalDraft`)
 *  - Rotate keeps the draft until the Update finishes (Core rotates every
 *    service using the config), then clears it and refreshes the inspect
 *  - the Reset button discards the draft
 */
import { computed, ref, watch } from "vue";
import { History, Save } from "lucide-vue-next";
import { useExecute, useLocalDraft, usePermissions, useRead, waitForUpdate, requestErrorMessage } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { useI18n } from "@/i18n";
import { Button, CodeEditor, ConfirmModal, StatusBadge } from "@/ui";

const props = defineProps<{
  swarm: string;
  config: string;
}>();

const { t } = useI18n();
const permissions = usePermissions({ type: "Swarm", id: props.swarm });
const canExecute = computed(() => permissions.value.canExecute);

const inspect = useRead("InspectSwarmConfig", () => ({ swarm: props.swarm, config: props.config }));

const name = computed(() => inspect.data.value?.Spec?.Name);
const originalData = computed(() => decodeConfigData(inspect.data.value?.Spec?.Data));

/** Swarm config data is returned base64url-encoded by Docker. */
function decodeConfigData(data: string | undefined): string {
  if (!data) return "";
  try {
    const normalized = data.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return data;
  }
}

/** Language from the config's name (e.g. `config.yaml`). */
const language = computed(() => {
  const lower = (name.value ?? "").toLowerCase();
  if (lower.endsWith(".json")) return "json";
  if (lower.endsWith(".toml")) return "toml";
  if (lower.endsWith(".yaml") || lower.endsWith(".yml")) return "yaml";
  return "plaintext";
});

const { draft, setDraft } = useLocalDraft<{ edit: string | undefined }>({
  key: `swarm-${props.swarm}-config-${props.config}-edit-v2`,
  defaultValue: { edit: undefined },
  readOnly: !canExecute.value,
});

const edit = computed(() => draft.value.edit);
const content = computed(() => edit.value ?? originalData.value);
const dirty = computed(() => edit.value !== undefined);
const rotating = ref(false);
const confirmOpen = ref(false);

watch(
  () => canExecute.value,
  (can) => {
    if (can) return;
    // A read-only user must not keep a writable draft.
    if (edit.value !== undefined) setDraft({ edit: undefined });
  },
  { immediate: true },
);

const { mutateAsync: rotateConfig } = useExecute("RotateSwarmConfig");

async function onRotate() {
  if (!name.value || edit.value === undefined) return;
  const rotated = edit.value;
  let update;
  try {
    update = await rotateConfig({ swarm: props.swarm, config: name.value, data: rotated });
  } catch {
    // The execute call surfaces the Core error.
    return;
  }
  void toast(t("swarm.config.rotating"));
  rotating.value = true;
  try {
    const done = await waitForUpdate(update);
    if (done.success) {
      void toast(t("swarm.config.rotated"), "success");
      // Only clear if the draft has not been edited again meanwhile.
      if (edit.value === rotated) setDraft({ edit: undefined });
      await inspect.refetch();
    } else {
      void toast(t("swarm.config.rotateFailed"), "error");
    }
  } catch (e) {
    void toast(t("swarm.config.rotateFollowFailed", { error: requestErrorMessage(e) }), "error");
  } finally {
    rotating.value = false;
  }
}

const errorText = computed(() => {
  if (inspect.error.value) return t("swarm.errors.inspectConfig");
  if (!inspect.data.value && !inspect.isPending.value) {
    return t("swarm.errors.configNotFound", { name: props.config });
  }
  return undefined;
});
</script>

<template>
  <section class="config-edit">
    <header class="config-edit__head">
      <div class="config-edit__title">
        <h3>{{ t("swarm.config.data") }}</h3>
        <StatusBadge v-if="dirty" :label="t('common.unsavedChanges')" tone="warning" />
      </div>
      <div v-if="canExecute" class="config-edit__actions">
        <Button
          v-if="dirty"
          variant="ghost"
          size="sm"
          @click="setDraft({ edit: undefined })"
        >
          <History :size="15" />
          {{ t("common.reset") }}
        </Button>
        <ConfirmModal
          v-model:open="confirmOpen"
          :title="t('swarm.config.rotateTitle', { name: name ?? config })"
          :confirm-label="t('swarm.config.rotate')"
          :confirm-name="name ?? config"
          danger
          :loading="rotating"
          @confirm="onRotate"
        >
          <p>{{ t("swarm.config.rotateDescription") }}</p>
        </ConfirmModal>
        <Button variant="primary" size="sm" :disabled="!dirty || rotating" @click="confirmOpen = true">
          <Save :size="15" />
          {{ t("swarm.config.rotate") }}
        </Button>
      </div>
    </header>

    <p v-if="errorText" class="config-edit__error">{{ errorText }}</p>
    <p v-else-if="inspect.isPending.value" class="config-edit__loading">{{ t("common.loading") }}</p>
    <CodeEditor
      v-else
      :model-value="content || t('swarm.config.empty')"
      :language="language"
      :read-only="!canExecute"
      @update:model-value="setDraft({ edit: $event })"
    />
  </section>
</template>

<style scoped>
.config-edit {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.config-edit__head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.config-edit__title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.config-edit__title h3 {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 650;
  color: var(--text);
}
.config-edit__actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.config-edit__error {
  margin: 0;
  color: var(--danger);
  font-size: 0.9rem;
}
.config-edit__loading {
  margin: 0;
  color: var(--muted);
  font-size: 0.9rem;
}
</style>
