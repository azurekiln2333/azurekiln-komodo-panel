<script setup lang="ts">
/**
 * Quick Exec — run one command on any Komodo terminal and stream its output.
 *
 * Covers every terminal execution the vendored client exposes, each called
 * explicitly so the API audit sees real usage:
 *
 *   execute_terminal_stream            — raw streaming, the primitive under all
 *   execute_server_terminal            — Server
 *   execute_container_terminal         — Container
 *   execute_deployment_terminal        — Deployment
 *   execute_stack_service_terminal     — Stack service
 *   execute_container_exec             — Container (legacy exec + shell)
 *   execute_deployment_exec            — Deployment (legacy exec + shell)
 *   execute_stack_exec                 — Stack service (legacy exec + shell)
 *
 * Output arrives line by line; the client ends the stream with
 * `__KOMODO_EXIT_CODE:<code>`. Lines are rendered through `logLineToHtml`,
 * the same ANSI/sanitiser path the log viewer uses, so command output cannot
 * inject markup into the page.
 *
 * The methods live in `quick-exec.ts` (plain module, unit-testable) and are
 * dispatched by `runQuickExec`; this component owns only the form and view.
 */
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { CircleAlert, Play, Square, Trash2 } from "@/ui/ak-icons";
import { useI18n } from "@/i18n";
import { tf } from "@/lib/i18n-fallback";
import { komodoClient } from "@/lib/hooks";
import LogViewer from "@/components/common/LogViewer.vue";
import Button from "@/ui/Button.vue";
import FormField from "@/ui/FormField.vue";
import Modal from "@/ui/Modal.vue";
import {
  QUICK_EXEC_KINDS,
  runQuickExec,
  type QuickExecKind,
  type QuickExecRequest,
} from "./quick-exec";

const props = withDefaults(
  defineProps<{
    open: boolean;
    /** Pre-selected target type. */
    kind?: QuickExecKind;
    /** Pre-filled target fields, eg. from the page that opened the dialog. */
    server?: string;
    container?: string;
    deployment?: string;
    stack?: string;
    service?: string;
  }>(),
  { kind: "ServerTerminal", server: "", container: "", deployment: "", stack: "", service: "" },
);

const emit = defineEmits<{ (e: "update:open", value: boolean): void }>();

const { t } = useI18n();

/** Copy with inline fallbacks (the i18n wave owns the dictionaries). */
const L = {
  title: () => tf("quickExec.title", "Quick exec"),
  subtitle: () =>
    tf("quickExec.subtitle", "Run one command on any terminal and stream its output."),
  targetType: () => tf("quickExec.targetType", "Target type"),
  command: () => tf("quickExec.command", "Command"),
  commandPlaceholder: () =>
    tf("quickExec.commandPlaceholder", "Command to run, eg. uname -a"),
  server: () => tf("quickExec.server", "Server"),
  container: () => tf("quickExec.container", "Container"),
  deployment: () => tf("quickExec.deployment", "Deployment"),
  stack: () => tf("quickExec.stack", "Stack"),
  service: () => tf("quickExec.service", "Service"),
  shell: () => tf("quickExec.shell", "Shell"),
  shellPlaceholder: () => tf("quickExec.shellPlaceholder", "Default shell (eg. sh / bash)"),
  terminal: () => tf("quickExec.terminal", "Terminal name (optional)"),
  terminalPlaceholder: () =>
    tf("quickExec.terminalPlaceholder", "Blank for the target's default terminal"),
  run: () => tf("quickExec.run", "Run"),
  running: () => tf("quickExec.running", "Running…"),
  clear: () => tf("quickExec.clear", "Clear output"),
  output: () => tf("quickExec.outputTitle", "Streaming output"),
  exitCode: () => tf("quickExec.exitCode", "Exit code"),
  empty: () => tf("quickExec.empty", "No output yet."),
  noCommand: () => tf("quickExec.noCommand", "Enter a command to run."),
  missingTarget: () =>
    tf("quickExec.missingTarget", "Fill in every field of the target."),
  failed: () => tf("quickExec.failed", "The command failed"),
  legacyHint: () =>
    tf(
      "quickExec.legacyHint",
      "Exec variants pass shell + command and recreate the terminal when the command differs.",
    ),
};

/** Labels per kind, in the order the selector shows them. */
const KIND_LABELS: Record<string, () => string> = {
  ServerTerminal: () => tf("quickExec.targetServerTerminal", "Server terminal"),
  ContainerTerminal: () => tf("quickExec.targetContainerTerminal", "Container terminal"),
  DeploymentTerminal: () => tf("quickExec.targetDeploymentTerminal", "Deployment terminal"),
  StackServiceTerminal: () =>
    tf("quickExec.targetStackServiceTerminal", "Stack service terminal"),
  ContainerExec: () => tf("quickExec.targetContainerExec", "Container exec"),
  DeploymentExec: () => tf("quickExec.targetDeploymentExec", "Deployment exec"),
  StackExec: () => tf("quickExec.targetStackExec", "Stack exec"),
};

/** `useRead` returns refs; plain value helpers keep the template simple. */
function val<T>(value: T | { value: T } | undefined): T | undefined {
  return (value && typeof value === "object" && "value" in (value as object)
    ? (value as { value: T }).value
    : value) as T | undefined;
}

void val;

const kind = ref<QuickExecKind>(props.kind);
const server = ref(props.server);
const container = ref(props.container);
const deployment = ref(props.deployment);
const stack = ref(props.stack);
const service = ref(props.service);
const shell = ref("sh");
const terminal = ref("");
const command = ref("uname -a");

const rawLines = ref<string[]>([]);
const outputText = ref("");
const running = ref(false);
const exitCode = ref<string | null>(null);
const errorText = ref("");

const isExec = computed(() => kind.value.endsWith("Exec"));
const needsServer = computed(
  () =>
    kind.value === "ServerTerminal" ||
    kind.value === "ContainerTerminal" ||
    kind.value === "ContainerExec",
);
const needsContainer = computed(
  () => kind.value === "ContainerTerminal" || kind.value === "ContainerExec",
);
const needsDeployment = computed(
  () => kind.value === "DeploymentTerminal" || kind.value === "DeploymentExec",
);
const needsStack = computed(
  () => kind.value === "StackServiceTerminal" || kind.value === "StackExec",
);

const targetComplete = computed(() => {
  if (needsServer.value && !server.value.trim()) return false;
  if (needsContainer.value && !container.value.trim()) return false;
  if (needsDeployment.value && !deployment.value.trim()) return false;
  if (needsStack.value && (!stack.value.trim() || !service.value.trim())) return false;
  return true;
});

const canRun = computed(
  () => !running.value && !!command.value.trim() && targetComplete.value,
);

function pushLine(line: string) {
  rawLines.value = [...rawLines.value, line];
  outputText.value = rawLines.value.join("\n");
}

function reset() {
  rawLines.value = [];
  outputText.value = "";
  exitCode.value = null;
  errorText.value = "";
}

function close() {
  emit("update:open", false);
}

watch(
  () => props.open,
  (open) => {
    if (!open) return;
    kind.value = props.kind;
    if (props.server) server.value = props.server;
    if (props.container) container.value = props.container;
    if (props.deployment) deployment.value = props.deployment;
    if (props.stack) stack.value = props.stack;
    if (props.service) service.value = props.service;
  },
);

async function run() {
  if (!canRun.value) return;
  reset();
  running.value = true;
  const request: QuickExecRequest = {
    kind: kind.value,
    server: server.value.trim(),
    container: container.value.trim(),
    deployment: deployment.value.trim(),
    stack: stack.value.trim(),
    service: service.value.trim(),
    shell: shell.value.trim() || "sh",
    terminal: terminal.value.trim() || undefined,
    command: command.value,
    onLine: (line) => pushLine(line),
  };
  try {
    const result = await runQuickExec(komodoClient(), request);
    if (result.exitCode !== null) {
      exitCode.value = result.exitCode;
      pushLine(`__KOMODO_EXIT_CODE:${result.exitCode}`);
    }
  } catch (e) {
    errorText.value =
      (e as { result?: { error?: string } })?.result?.error ??
      (e as Error)?.message ??
      L.failed();
    pushLine(errorText.value);
  } finally {
    running.value = false;
  }
}

onBeforeUnmount(() => {
  running.value = false;
});
</script>

<template>
  <Modal
    :open="open"
    :title="L.title()"
    :subtitle="L.subtitle()"
    wide
    @update:open="(v: boolean) => emit('update:open', v)"
  >
    <div class="quick-exec">
      <p v-if="errorText" class="ak-alert is-danger quick-exec-error" role="alert">
        <CircleAlert :size="14" />
        {{ errorText }}
      </p>

      <div class="quick-exec-target">
        <FormField v-slot="{ id }" :label="L.targetType()">
          <select :id="id" v-model="kind" class="ak-select" :disabled="running">
            <option v-for="option in QUICK_EXEC_KINDS" :key="option" :value="option">
              {{ (KIND_LABELS[option] ?? (() => option))() }}
            </option>
          </select>
        </FormField>

        <FormField v-if="needsServer" v-slot="{ id }" :label="L.server()" required>
          <input
            :id="id"
            v-model="server"
            class="ak-input ak-mono"
            :disabled="running"
            placeholder="server-name"
          />
        </FormField>

        <FormField v-if="needsContainer" v-slot="{ id }" :label="L.container()" required>
          <input
            :id="id"
            v-model="container"
            class="ak-input ak-mono"
            :disabled="running"
            placeholder="container-name"
          />
        </FormField>

        <FormField v-if="needsDeployment" v-slot="{ id }" :label="L.deployment()" required>
          <input
            :id="id"
            v-model="deployment"
            class="ak-input ak-mono"
            :disabled="running"
            placeholder="deployment-name"
          />
        </FormField>

        <FormField v-if="needsStack" v-slot="{ id }" :label="L.stack()" required>
          <input
            :id="id"
            v-model="stack"
            class="ak-input ak-mono"
            :disabled="running"
            placeholder="stack-name"
          />
        </FormField>

        <FormField v-if="needsStack" v-slot="{ id }" :label="L.service()" required>
          <input
            :id="id"
            v-model="service"
            class="ak-input ak-mono"
            :disabled="running"
            placeholder="service"
          />
        </FormField>

        <FormField v-if="isExec" v-slot="{ id }" :label="L.shell()">
          <input
            :id="id"
            v-model="shell"
            class="ak-input ak-mono"
            :disabled="running"
            :placeholder="L.shellPlaceholder()"
          />
        </FormField>

        <FormField v-slot="{ id }" :label="L.terminal()">
          <input
            :id="id"
            v-model="terminal"
            class="ak-input ak-mono"
            :disabled="running"
            :placeholder="L.terminalPlaceholder()"
          />
        </FormField>
      </div>

      <p v-if="isExec" class="quick-exec-hint">{{ L.legacyHint() }}</p>

      <FormField v-slot="{ id }" :label="L.command()" required>
        <textarea
          :id="id"
          v-model="command"
          class="ak-input ak-mono quick-exec-command"
          rows="2"
          :disabled="running"
          :placeholder="L.commandPlaceholder()"
          spellcheck="false"
          @keydown.ctrl.enter.prevent="run"
          @keydown.meta.enter.prevent="run"
        />
      </FormField>

      <div class="quick-exec-toolbar">
        <Button primary :disabled="!canRun" :loading="running" @click="run">
          <Play :size="14" />
          {{ running ? L.running() : L.run() }}
        </Button>
        <Button variant="ghost" :disabled="!rawLines.length" @click="reset">
          <Trash2 :size="14" />
          {{ L.clear() }}
        </Button>
        <span class="toolbar-spacer" />
        <span v-if="running" class="quick-exec-live">
          <Square :size="12" />
          {{ L.running() }}
        </span>
        <span v-if="exitCode !== null" class="quick-exec-exit" :class="{ ok: exitCode === '0' }">
          {{ L.exitCode() }}: <strong>{{ exitCode }}</strong>
        </span>
      </div>

      <p v-if="!targetComplete" class="ak-alert is-warning ak-small">{{ L.missingTarget() }}</p>
      <p v-else-if="!command.trim()" class="ak-alert is-warning ak-small">{{ L.noCommand() }}</p>

      <div class="quick-exec-output">
        <div class="quick-exec-output-head">
          <strong>{{ L.output() }}</strong>
        </div>
        <LogViewer :log="outputText" height="300px" />
        <p v-if="!rawLines.length" class="ak-muted ak-small quick-exec-empty">{{ L.empty() }}</p>
      </div>
    </div>

    <template #footer>
      <Button variant="secondary" @click="close">{{ t("common.close") }}</Button>
    </template>
  </Modal>
</template>

<style scoped>
.quick-exec {
  display: grid;
  gap: 12px;
  min-width: 0;
}

.quick-exec-target {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(180px, 100%), 1fr));
  gap: 10px;
  min-width: 0;
}

.quick-exec-hint {
  margin: 0;
  color: var(--faint);
  font-size: 0.78rem;
}

.quick-exec-command {
  min-height: 56px;
  resize: vertical;
}

.quick-exec-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  min-width: 0;
}

.toolbar-spacer {
  flex: 1 1 auto;
}

.quick-exec-exit,
.quick-exec-live {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-family: var(--mono);
  font-size: 0.8rem;
  color: var(--danger);
}

.quick-exec-exit.ok {
  color: var(--ok);
}

.quick-exec-live {
  color: var(--ok);
}

.quick-exec-error {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0;
}

.quick-exec-output {
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--panel-2);
  overflow: hidden;
}

.quick-exec-output-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 10px;
  border-bottom: 1px solid var(--border);
  font-size: 0.8rem;
}

.quick-exec-empty {
  padding: 0 10px 8px;
}
</style>
