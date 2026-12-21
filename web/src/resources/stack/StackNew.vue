<script setup lang="ts">
/**
 * `New Stack` dialog (`CreateStack`).
 *
 * A Stack needs a name and a deploy target: a Server (Compose mode) or a
 * Swarm (Swarm mode). The target is picked here and passed as the initial
 * `config`, so the new Stack lands on the host the operator chose and the
 * Stack's Config tab opens with the rest of the settings to fill in.
 *
 * Mirrors `StackComponents.New` (`NewResourceWithDeployTarget`) in
 * `komodo-main/ui/src/resources/stack/index.tsx`.
 */
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "@/i18n";
import { useRead, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button, FormField, Modal } from "@/ui";

const props = withDefaults(
  defineProps<{
    /** Open the dialog as soon as it mounts. */
    open?: boolean;
  }>(),
  { open: false },
);

const emit = defineEmits<{
  (e: "update:open", value: boolean): void;
}>();

const { t } = useI18n();
const router = useRouter();

const open = ref(props.open);

const servers = useRead("ListServers", {}, { refetchInterval: false });
const swarms = useRead("ListSwarms", {}, { refetchInterval: false });

const serverOptions = computed(() =>
  (servers.data.value ?? []).map((server) => ({
    value: server.id,
    label: server.name,
  })),
);
const swarmOptions = computed(() =>
  (swarms.data.value ?? []).map((swarm) => ({ value: swarm.id, label: swarm.name })),
);

const name = ref("");
const mode = ref<"server" | "swarm">("server");
const serverId = ref("");
const swarmId = ref("");

const canSubmit = computed(() => {
  if (!name.value.trim()) return false;
  return mode.value === "server" ? !!serverId.value : !!swarmId.value;
});

const { mutateAsync: createStack, isPending } = useWrite("CreateStack", {
  onSuccess: (created) => {
    toast(t("stacks.toast.created", { name: created?.name ?? name.value.trim() }), "success");
    close();
    if (created?.name) {
      void router.push(`/stacks/${encodeURIComponent(created._id?.$oid ?? created.name)}`);
    }
  },
});

function close() {
  open.value = false;
  emit("update:open", false);
}

async function submit() {
  if (!canSubmit.value) return;
  const config =
    mode.value === "server"
      ? { server_id: serverId.value }
      : { swarm_id: swarmId.value };
  try {
    await createStack({ name: name.value.trim(), config } as never);
  } catch {
    // `useWrite` already toasted the failure.
  }
}
</script>

<template>
  <Button variant="primary" @click="open = true">
    <template #icon-left>
      <svg
        class="ak-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M12 5v14M5 12h14" />
      </svg>
    </template>
    {{ t("stacks.new.title") }}
  </Button>

  <Modal :open="open" :title="t('stacks.new.title')" @close="close">
    <div class="stack-new">
      <FormField :label="t('common.name')" html-for="stack-new-name" required>
        <input
          id="stack-new-name"
          v-model="name"
          class="ak-input"
          type="text"
          autocomplete="off"
          spellcheck="false"
          :placeholder="t('stacks.new.namePlaceholder')"
          @keydown.enter.prevent="submit"
        />
      </FormField>

      <div class="stack-new__mode" role="radiogroup" :aria-label="t('stacks.config.deployTarget')">
        <label class="stack-new__choice" :class="{ 'is-selected': mode === 'server' }">
          <input v-model="mode" type="radio" value="server" />
          <span>
            <strong>{{ t("stacks.config.server") }}</strong>
            <span class="ak-small ak-muted">{{ t("stacks.config.serverHint") }}</span>
          </span>
        </label>
        <label class="stack-new__choice" :class="{ 'is-selected': mode === 'swarm' }">
          <input v-model="mode" type="radio" value="swarm" />
          <span>
            <strong>{{ t("stacks.config.swarm") }}</strong>
            <span class="ak-small ak-muted">{{ t("stacks.config.swarmHint") }}</span>
          </span>
        </label>
      </div>

      <FormField
        v-if="mode === 'server'"
        :label="t('stacks.config.server')"
        html-for="stack-new-server"
        required
      >
        <select id="stack-new-server" v-model="serverId" class="ak-select">
          <option value="" disabled>{{ t("stacks.config.selectServer") }}</option>
          <option v-for="option in serverOptions" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
      </FormField>

      <FormField
        v-else
        :label="t('stacks.config.swarm')"
        html-for="stack-new-swarm"
        required
      >
        <select id="stack-new-swarm" v-model="swarmId" class="ak-select">
          <option value="" disabled>{{ t("stacks.config.selectSwarm") }}</option>
          <option v-for="option in swarmOptions" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>
      </FormField>
    </div>

    <template #footer>
      <Button variant="ghost" :disabled="isPending" @click="close">
        {{ t("common.cancel") }}
      </Button>
      <Button
        variant="primary"
        :loading="isPending"
        :disabled="!canSubmit"
        @click="submit"
      >
        {{ t("stacks.new.create") }}
      </Button>
    </template>
  </Modal>
</template>

<style scoped>
.stack-new {
  display: grid;
  gap: 12px;
}

.stack-new__mode {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.stack-new__choice {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--panel-2);
  cursor: pointer;
}

.stack-new__choice.is-selected {
  border-color: var(--accent);
  background: var(--accent-weak);
}

.stack-new__choice input {
  margin-top: 3px;
}

.stack-new__choice span {
  display: grid;
  gap: 2px;
  min-width: 0;
}
</style>
