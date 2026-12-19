<script setup lang="ts">
/**
 * Create a Swarm secret or config: a name and its content.
 *
 * Mirrors `komodo-main/ui/src/resources/swarm/new/secret-or-config.tsx`:
 * one dialog for both kinds, closes only once the resource is created
 * (the create runs after the execute answer, followed with `waitForUpdate`).
 */
import { computed, ref, watch } from "vue";
import { useExecute, useInvalidate, usePermissions, waitForUpdate, requestErrorMessage } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { useI18n } from "@/i18n";
import { Button, CodeEditor, FormField, Modal } from "@/ui";

type Kind = "Secret" | "Config";

const props = withDefaults(
  defineProps<{
    kind: Kind;
    swarmId: string;
    disabled?: boolean;
    triggerLabel?: string;
  }>(),
  { disabled: false, triggerLabel: undefined },
);

const { t } = useI18n();
const open = ref(false);
const invalidate = useInvalidate();
const perms = usePermissions({ type: "Swarm", id: props.swarmId });
const canExecute = computed(() => perms.value.canExecute);

const name = ref("");
const data = ref("");
const waiting = ref(false);

const { mutateAsync: createSecret, isPending: secretPending } = useExecute("CreateSwarmSecret");
const { mutateAsync: createConfig, isPending: configPending } = useExecute("CreateSwarmConfig");

const isPending = computed(() =>
  props.kind === "Secret" ? secretPending.value : configPending.value,
);
const noun = computed(() => t(`swarm.type.${props.kind.toLowerCase()}`));
const nameInvalid = computed(() => !name.value.trim());
const contentInvalid = computed(() => !data.value);

watch(open, (isOpen) => {
  if (isOpen) {
    name.value = "";
    data.value = "";
  }
});

/** Language from the name's extension, so the editor highlights configs. */
const language = computed(() => {
  const lower = name.value.toLowerCase();
  if (lower.endsWith(".yaml") || lower.endsWith(".yml")) return "yaml";
  if (lower.endsWith(".json")) return "json";
  if (lower.endsWith(".toml")) return "toml";
  if (lower.endsWith(".ini") || lower.endsWith(".env") || lower.endsWith(".conf")) return "ini";
  if (lower.endsWith(".md")) return "markdown";
  return "plaintext";
});

/** Closes the dialog only once it was created. */
async function onConfirm(): Promise<boolean> {
  let update: unknown;
  try {
    update =
      props.kind === "Secret"
        ? await createSecret({ swarm: props.swarmId, name: name.value, data: data.value })
        : await createConfig({ swarm: props.swarmId, name: name.value, data: data.value });
  } catch {
    // The execute call shows the error.
    return false;
  }
  waiting.value = true;
  try {
    const done = await waitForUpdate(update as never);
    if (!done.success) {
      toast(t("swarm.create.failed", { type: noun.value }), "error");
      return false;
    }
  } catch (e) {
    toast(t("swarm.create.followFailed", { error: requestErrorMessage(e) }), "error");
    return false;
  } finally {
    waiting.value = false;
  }
  invalidate([props.kind === "Secret" ? "ListSwarmSecrets" : "ListSwarmConfigs"]);
  toast(t("swarm.create.succeeded", { type: noun.value }), "success");
  open.value = false;
  return true;
}

const isDisabled = computed(() => props.disabled || !canExecute.value);
const canSubmit = computed(() => !nameInvalid.value && !contentInvalid.value);
</script>

<template>
  <Button variant="primary" :disabled="isDisabled" @click="open = true">
    <slot>{{ triggerLabel ?? t("swarm.create.button", { type: noun }) }}</slot>
  </Button>

  <Modal v-model:open="open" :title="t('swarm.create.title', { type: noun })" size="xl">
    <div class="new-sc">
      <FormField :label="t('common.name')" :error="nameInvalid ? t('errors.required') : undefined">
        <input
          v-model="name"
          class="new-sc__input"
          autofocus
          :placeholder="kind === 'Secret' ? 'db_password' : 'config.yaml'"
        />
      </FormField>

      <FormField :label="t('swarm.create.content')">
        <CodeEditor v-model="data" :language="language" :read-only="!canExecute" />
      </FormField>

      <p v-if="kind === 'Secret'" class="new-sc__note">{{ t("swarm.create.secretNote") }}</p>
    </div>

    <template #footer>
      <Button variant="ghost" @click="open = false">{{ t("common.cancel") }}</Button>
      <Button
        variant="primary"
        :disabled="!canSubmit"
        :loading="isPending || waiting"
        @click="onConfirm"
      >
        {{ t("common.create") }}
      </Button>
    </template>
  </Modal>
</template>

<style scoped>
.new-sc {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.new-sc__input {
  width: 100%;
  max-width: 340px;
  padding: 7px 10px;
  font: inherit;
  color: var(--text);
  background: var(--panel);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-8, 8px);
}
.new-sc__input:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}
.new-sc__note {
  margin: 0;
  font-size: 0.84rem;
  color: var(--muted);
  line-height: 1.5;
}
</style>
