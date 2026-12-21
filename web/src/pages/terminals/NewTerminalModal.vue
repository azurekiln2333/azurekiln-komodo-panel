<script setup lang="ts">
/**
 * `NewTerminalModal` — create a terminal from the global `/terminals` page.
 *
 * Supports all four Komodo terminal target types:
 *   - Server      (pick a reachable server)
 *   - Container   (server + running container, Exec / Attach mode)
 *   - Stack       (stack + service, Exec / Attach mode)
 *   - Deployment  (pick a running deployment)
 *
 * Ported from `komodo-main/ui/src/pages/terminals/new.tsx`.
 */
import { computed, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { Terminal as TerminalIcon } from "@/ui/ak-icons";
import { Types } from "@/api/komodo-client";
import { useRead, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { terminalLink } from "@/lib/links";
import { useI18n } from "@/i18n";
import Modal from "@/ui/Modal.vue";
import Button from "@/ui/Button.vue";
import FormField from "@/ui/FormField.vue";
import ResourceSelector from "@/resources/shared/ResourceSelector.vue";

const props = defineProps<{ open: boolean }>();

const emit = defineEmits<{
  (e: "update:open", value: boolean): void;
  (e: "created", terminal: Types.Terminal): void;
}>();

const { t } = useI18n();
const router = useRouter();

const TERMINAL_TYPES: Types.TerminalTarget["type"][] = [
  "Server",
  "Container",
  "Stack",
  "Deployment",
];

const type = ref<Types.TerminalTarget["type"]>("Server");
const name = ref("");
const command = ref("");
const mode = ref<Types.ContainerTerminalMode>(Types.ContainerTerminalMode.Exec);

// Selected targets (per type, preserved while switching the type).
const server = ref("");
const containerServer = ref("");
const container = ref("");
const stack = ref("");
const service = ref("");
const deployment = ref("");

// Track whether the operator has touched the target so defaults don't
// overwrite an explicit pick when the list query resolves later.
const touched = ref({ server: false, containerServer: false, stack: false, deployment: false });

const serversQuery = useRead("ListServers", {
  query: { specific: { states: [Types.ServerState.Ok] } },
  limit: 1,
});
const stacksQuery = useRead("ListStacks", {
  query: {
    specific: {
      states: [Types.StackState.Running, Types.StackState.Unhealthy],
    },
  },
  limit: 1,
});
const deploymentsQuery = useRead("ListDeployments", {
  query: {
    specific: {
      states: [
        Types.DeploymentState.Running,
        Types.DeploymentState.Unhealthy,
      ],
    },
  },
  limit: 1,
});

const firstServer = computed(() => serversQuery.data.value?.[0]?.id ?? "");
const firstStack = computed(() => stacksQuery.data.value?.[0]?.id ?? "");
const firstDeployment = computed(
  () => deploymentsQuery.data.value?.[0]?.id ?? "",
);

watch(
  [firstServer, () => props.open],
  () => {
    if (!touched.value.server) server.value = firstServer.value;
    if (!touched.value.containerServer) containerServer.value = firstServer.value;
  },
  { immediate: true },
);
watch([firstStack, () => props.open], () => {
  if (!touched.value.stack) stack.value = firstStack.value;
});
watch([firstDeployment, () => props.open], () => {
  if (!touched.value.deployment) deployment.value = firstDeployment.value;
});

// Containers of the chosen container server.
const containersQuery = useRead(
  "ListContainers",
  () => ({ server: containerServer.value }),
  { enabled: computed(() => !!containerServer.value && type.value === "Container") },
);
const containers = computed(() =>
  (containersQuery.data.value ?? []).filter(
    (item) => item.state === Types.ContainerStateStatusEnum.Running,
  ),
);

// Services of the chosen stack.
const stackServicesQuery = useRead(
  "ListStackServices",
  () => ({ stack: stack.value }),
  { enabled: computed(() => !!stack.value && type.value === "Stack") },
);
const stackServices = computed(() =>
  (stackServicesQuery.data.value ?? [])
    .map((item) => item.service)
    .filter((name): name is string => !!name),
);

const showMode = computed(
  () => type.value === "Container" || type.value === "Stack",
);
const showCommand = computed(
  () => !(showMode.value && mode.value === Types.ContainerTerminalMode.Attach),
);

const commandPlaceholder = computed(() =>
  type.value === "Server" ? "bash" : "sh",
);

const { mutateAsync: createTerminal, isPending } = useWrite("CreateTerminal", {
  onSuccess: () => {
    toast(t("terminals.created"), "success");
  },
});

function reset() {
  name.value = "";
  command.value = "";
  mode.value = Types.ContainerTerminalMode.Exec;
  service.value = "";
  container.value = "";
  touched.value = { server: false, containerServer: false, stack: false, deployment: false };
}

function cancel() {
  reset();
  emit("update:open", false);
}

async function submit() {
  let target: Types.TerminalTarget;
  if (type.value === "Server") {
    target = { type: "Server", params: { server: server.value } };
  } else if (type.value === "Container") {
    target = {
      type: "Container",
      params: { server: containerServer.value, container: container.value },
    };
  } else if (type.value === "Stack") {
    target = {
      type: "Stack",
      params: { stack: stack.value, service: service.value },
    };
  } else {
    target = {
      type: "Deployment",
      params: { deployment: deployment.value },
    };
  }
  const terminal = await createTerminal({
    name: name.value,
    target,
    command: command.value || undefined,
    mode: showMode.value ? mode.value : undefined,
  });
  reset();
  emit("update:open", false);
  emit("created", terminal);
  if (terminal?.name) {
    void router.push(terminalLink(terminal));
  }
}

const containerOptions = computed(() =>
  containers.value.map((item) => ({
    value: item.name,
    label: item.name,
  })),
);
const stackServiceOptions = computed(() =>
  stackServices.value.map((item) => ({
    value: item,
    label: item,
  })),
);

function onModeChange(next: Types.ContainerTerminalMode) {
  mode.value = next;
  if (next === Types.ContainerTerminalMode.Attach && !name.value) {
    name.value = "attach";
  }
}
</script>

<template>
  <Modal
    :open="props.open"
    :title="t('terminals.new')"
    @update:open="emit('update:open', $event)"
  >
    <div class="new-terminal-form">
      <FormField :label="t('terminals.type')">
        <select v-model="type" class="ak-select">
          <option v-for="item in TERMINAL_TYPES" :key="item" :value="item">
            {{ t(`terminals.${item.toLowerCase()}`) }}
          </option>
        </select>
      </FormField>

      <template v-if="type === 'Server'">
        <FormField :label="t('terminals.server')">
          <ResourceSelector
            type="Server"
            :selected="server"
            :state="Types.ServerState.Ok"
            @select="server = $event; touched.server = true"
          />
        </FormField>
      </template>

      <template v-else-if="type === 'Container'">
        <FormField :label="t('terminals.server')">
          <ResourceSelector
            type="Server"
            :selected="containerServer"
            :state="Types.ServerState.Ok"
            @select="containerServer = $event; touched.containerServer = true"
          />
        </FormField>
        <FormField :label="t('terminals.container')">
          <select v-model="container" class="ak-select">
            <option value="">—</option>
            <option
              v-for="item in containerOptions"
              :key="item.value"
              :value="item.value"
            >
              {{ item.label }}
            </option>
          </select>
        </FormField>
      </template>

      <template v-else-if="type === 'Stack'">
        <FormField :label="t('terminals.stack')">
          <ResourceSelector
            type="Stack"
            :selected="stack"
            :state="Types.StackState.Running"
            @select="stack = $event; touched.stack = true"
          />
        </FormField>
        <FormField :label="t('terminals.service')">
          <select v-model="service" class="ak-select">
            <option value="">—</option>
            <option
              v-for="item in stackServiceOptions"
              :key="item.value"
              :value="item.value"
            >
              {{ item.label }}
            </option>
          </select>
        </FormField>
      </template>

      <template v-else>
        <FormField :label="t('terminals.deployment')">
          <ResourceSelector
            type="Deployment"
            :selected="deployment"
            :state="Types.DeploymentState.Running"
            @select="deployment = $event; touched.deployment = true"
          />
        </FormField>
      </template>

      <FormField :label="t('terminals.name')">
        <input
          v-model="name"
          class="ak-input"
          type="text"
          autocomplete="off"
          spellcheck="false"
          :placeholder="t('terminals.namePlaceholder')"
        />
      </FormField>

      <FormField v-if="showMode" :label="t('terminals.mode')">
        <select
          :value="mode"
          class="ak-select"
          @change="onModeChange(($event.target as HTMLSelectElement).value as Types.ContainerTerminalMode)"
        >
          <option value="exec">exec</option>
          <option value="attach">attach</option>
        </select>
      </FormField>

      <FormField v-if="showCommand" :label="t('terminals.initPrompt')" :hint="t('terminals.initPromptHint')">
        <input
          v-model="command"
          class="ak-input ak-mono"
          type="text"
          autocomplete="off"
          spellcheck="false"
          :placeholder="commandPlaceholder"
        />
      </FormField>
    </div>

    <template #footer>
      <Button @click="cancel">{{ t("common.cancel") }}</Button>
      <Button variant="primary" :disabled="isPending" @click="submit">
        <TerminalIcon :size="14" />
        {{ isPending ? t("common.creating") : t("common.create") }}
      </Button>
    </template>
  </Modal>
</template>

<style scoped>
.new-terminal-form {
  display: grid;
  gap: 12px;
}
</style>
