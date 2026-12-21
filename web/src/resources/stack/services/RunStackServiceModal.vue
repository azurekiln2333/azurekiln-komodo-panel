<script setup lang="ts">
/**
 * `RunStackService` — a one-off `docker compose run` against one service.
 *
 * Mirrors Core's `RunStackService` parameters: the command (split on
 * whitespace), no TTY, no linked services, detach, service ports, pull, the
 * working directory, user, entrypoint and extra environment variables.
 *
 * Compose only: a Swarm Stack has no `docker compose run` (the modal is not
 * offered for one).
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { useExecute } from "@/lib/hooks";
import { Button, Modal, Switch } from "@/ui";
import { runServiceParams } from "../StackServices";
import { mutationOptionsAfterActionState } from "../executions/use-execution";

const props = withDefaults(
  defineProps<{
    stackId: string;
    service: string;
    open: boolean;
  }>(),
  {},
);

const emit = defineEmits<{ (e: "update:open", value: boolean): void }>();

const { t } = useI18n();

const command = ref("");
const noTty = ref(false);
const noDeps = ref(false);
const detach = ref(true);
const servicePorts = ref(false);
const pull = ref(false);
const workdir = ref("");
const user = ref("");
const entrypoint = ref("");
const env = ref("");

const { mutateAsync: run, isPending } = useExecute(
  "RunStackService",
  mutationOptionsAfterActionState(),
);

const params = computed(() =>
  runServiceParams({
    stack: props.stackId,
    service: props.service,
    command: command.value,
    noTty: noTty.value,
    noDeps: noDeps.value,
    detach: detach.value,
    servicePorts: servicePorts.value,
    pull: pull.value,
    workdir: workdir.value,
    user: user.value,
    entrypoint: entrypoint.value,
    env: env.value,
  }),
);

function close() {
  emit("update:open", false);
}

async function submit() {
  try {
    await run(params.value as never);
    emit("update:open", false);
  } catch {
    // `useExecute` already toasted the failure.
  }
}
</script>

<template>
  <Modal
    :open="open"
    :title="t('stacks.runService.title')"
    :subtitle="t('stacks.runService.subtitle', { service })"
    @update:open="emit('update:open', $event)"
    @close="close"
  >
    <div class="stack-run-service">
      <label class="ak-field">
        <span class="ak-label">{{ t("stacks.runService.command") }}</span>
        <input
          v-model="command"
          class="ak-input ak-mono"
          type="text"
          placeholder="sh -c 'echo hello'"
          spellcheck="false"
          autofocus
        />
        <span class="ak-hint">{{ t("stacks.runService.commandHint") }}</span>
      </label>

      <div class="stack-run-service__grid">
        <Switch v-model="noTty" :label="t('stacks.runService.noTty')" :hint="t('stacks.runService.noTtyHint')" />
        <Switch v-model="noDeps" :label="t('stacks.runService.noDeps')" :hint="t('stacks.runService.noDepsHint')" />
        <Switch v-model="detach" :label="t('stacks.runService.detach')" :hint="t('stacks.runService.detachHint')" />
        <Switch v-model="servicePorts" :label="t('stacks.runService.servicePorts')" :hint="t('stacks.runService.servicePortsHint')" />
        <Switch v-model="pull" :label="t('stacks.runService.pull')" :hint="t('stacks.runService.pullHint')" />
      </div>

      <div class="stack-run-service__grid-2">
        <label class="ak-field">
          <span class="ak-label">{{ t("stacks.runService.workdir") }}</span>
          <input v-model="workdir" class="ak-input ak-mono" type="text" placeholder="/app" spellcheck="false" />
        </label>
        <label class="ak-field">
          <span class="ak-label">{{ t("stacks.runService.user") }}</span>
          <input v-model="user" class="ak-input ak-mono" type="text" placeholder="root" spellcheck="false" />
        </label>
      </div>

      <label class="ak-field">
        <span class="ak-label">{{ t("stacks.runService.entrypoint") }}</span>
        <input v-model="entrypoint" class="ak-input ak-mono" type="text" placeholder="/bin/sh" spellcheck="false" />
      </label>

      <label class="ak-field">
        <span class="ak-label">{{ t("stacks.runService.env") }}</span>
        <textarea
          v-model="env"
          class="ak-textarea ak-mono"
          rows="3"
          placeholder="KEY=value"
          spellcheck="false"
        />
        <span class="ak-hint">{{ t("stacks.runService.envHint") }}</span>
      </label>

      <details class="stack-run-service__preview">
        <summary class="ak-small ak-muted">{{ t("stacks.runService.preview") }}</summary>
        <pre class="ak-mono ak-scroll">{{ JSON.stringify(params, null, 2) }}</pre>
      </details>
    </div>

    <template #footer>
      <Button :disabled="isPending" @click="close">{{ t("common.cancel") }}</Button>
      <Button variant="primary" :disabled="isPending" @click="submit">
        {{ isPending ? t("stacks.runService.running") : t("stacks.runService.run") }}
      </Button>
    </template>
  </Modal>
</template>

<style scoped>
.stack-run-service {
  display: grid;
  gap: 12px;
  min-width: 0;
}

.stack-run-service .ak-field {
  display: grid;
  gap: 5px;
}

.stack-run-service .ak-label {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-2);
}

.stack-run-service .ak-hint {
  font-size: 12px;
  color: var(--muted);
}

.stack-run-service__grid {
  display: grid;
  gap: 8px;
}

.stack-run-service__grid-2 {
  display: grid;
  gap: 10px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.stack-run-service__preview pre {
  margin: 6px 0 0;
  padding: 8px;
  max-height: 180px;
  overflow: auto;
  border-radius: var(--radius-sm);
  background: var(--panel-2);
  border: 1px solid var(--border);
  font-size: 12px;
}

@media (max-width: 560px) {
  .stack-run-service__grid-2 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
