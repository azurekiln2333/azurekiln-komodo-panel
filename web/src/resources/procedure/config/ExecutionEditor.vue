<template>
  <div class="exec-editor ak-stack-sm">
    <!-- One resource -->
    <template v-if="editorKind === 'resource'">
      <ResSelect
        :type="resourceBinding.type"
        :selected="resourceBinding.selected"
        :disabled="disabled"
        @select="setResource"
      />
    </template>

    <!-- Batch pattern + tags -->
    <template v-else-if="editorKind === 'batch'">
      <div class="exec-editor-row ak-row">
        <Button variant="secondary" :disabled="disabled" @click="openJson">
          {{ t("resources.procedure.editor.matchResources", { noun: batchNoun }) }}
        </Button>
        <span class="ak-mono exec-editor-pattern">{{
          batchParams(params).pattern || "…"
        }}</span>
        <Button
          variant="ghost"
          :disabled="disabled"
          @click="openPatternEditor"
        >
          {{ t("resources.procedure.editor.configure") }}
        </Button>
      </div>
    </template>

    <!-- Stack + services -->
    <template v-else-if="editorKind === 'stack-services'">
      <div class="exec-editor-row ak-row">
        <ResSelect
          type="Stack"
          :selected="(params?.stack as string | undefined) ?? ''"
          :disabled="disabled"
          @select="onStackSelect"
        />
        <select
          class="ak-select"
          :value="selectedService"
          :disabled="disabled"
          :aria-label="t('resources.procedure.editor.services')"
          @change="onServiceSelect"
        >
          <option value="">
            {{ t("resources.procedure.editor.allServices") }}
          </option>
          <option v-for="entry in stackServices" :key="entry.service" :value="entry.service">
            {{ entry.service }}
          </option>
        </select>
      </div>
    </template>

    <!-- Server + container -->
    <template v-else-if="editorKind === 'container'">
      <div class="exec-editor-row ak-row">
        <ResSelect
          type="Server"
          :selected="(params?.server as string | undefined) ?? ''"
          :disabled="disabled"
          @select="onServerSelect"
        />
        <input
          class="ak-input"
          type="text"
          :value="(params?.container as string | undefined) ?? ''"
          :placeholder="t('resources.procedure.editor.service')"
          :disabled="disabled"
          spellcheck="false"
          @input="onContainerInput"
        />
      </div>
    </template>

    <!-- Run Stack Service -->
    <template v-else-if="editorKind === 'run-stack-service'">
      <div class="exec-editor-row ak-row">
        <ResSelect
          type="Stack"
          :selected="(params?.stack as string | undefined) ?? ''"
          :disabled="disabled"
          @select="onStackSelect"
        />
        <select
          class="ak-select"
          :value="(params?.service as string | undefined) ?? ''"
          :disabled="disabled"
          :aria-label="t('resources.procedure.editor.service')"
          @change="onServiceSelect"
        >
          <option value="">
            {{ t("resources.procedure.editor.service") }}
          </option>
          <option v-for="entry in stackServices" :key="entry.service" :value="entry.service">
            {{ entry.service }}
          </option>
        </select>
        <Button variant="secondary" :disabled="disabled" @click="openRunEditor">
          {{ t("resources.procedure.editor.configure") }}
        </Button>
      </div>
    </template>

    <!-- SendAlert -->
    <template v-else-if="editorKind === 'send-alert'">
      <div class="exec-editor-row ak-row">
        <select
          class="ak-select exec-editor-level"
          :value="(params?.level as string | undefined) ?? 'Ok'"
          :disabled="disabled"
          :aria-label="t('resources.procedure.editor.alertLevel')"
          @change="onAlertLevel"
        >
          <option v-for="level in severityLevels" :key="level" :value="level">
            {{ level }}
          </option>
        </select>
        <input
          class="ak-input"
          type="text"
          :value="(params?.message as string | undefined) ?? ''"
          :placeholder="t('resources.procedure.editor.alertMessage')"
          :disabled="disabled"
          @input="onAlertMessage"
        />
        <Button variant="secondary" :disabled="disabled" @click="openAlertDetails">
          {{ t("resources.procedure.editor.details") }}
        </Button>
      </div>
      <div class="exec-editor-row ak-row">
        <span class="ak-muted">{{ t("resources.procedure.editor.alerters") }}</span>
        <label
          v-for="alerter in alerterList"
          :key="alerter.id"
          class="exec-editor-check"
        >
          <input
            type="checkbox"
            :checked="alerters.includes(alerter.id)"
            :disabled="disabled"
            @change="toggleAlerter(alerter.id)"
          />
          {{ alerter.name }}
        </label>
        <span
          v-if="alertersRequired"
          class="ak-text-danger ak-small"
        >{{ t("resources.procedure.editor.required") }}</span>
      </div>
    </template>

    <!-- Sleep -->
    <template v-else-if="editorKind === 'sleep'">
      <input
        class="ak-input exec-editor-ms"
        type="number"
        min="0"
        step="1"
        :value="sleepMs"
        :placeholder="t('resources.procedure.editor.sleepMs')"
        :aria-label="t('resources.procedure.editor.sleepMs')"
        :disabled="disabled"
        @input="setSleepMs"
      />
    </template>

    <!-- GlobalAutoUpdate -->
    <template v-else-if="editorKind === 'global-auto-update'">
      <Switch
        :model-value="!!params?.skip_auto_update"
        :label="t('resources.procedure.editor.skipRedeploy')"
        :disabled="disabled"
        @update:model-value="(v: boolean) => update({ skip_auto_update: v })"
      />
    </template>

    <!-- RotateCoreKeys -->
    <template v-else-if="editorKind === 'rotate-core-keys'">
      <Switch
        :model-value="!!params?.force"
        :label="t('resources.procedure.editor.force')"
        :disabled="disabled"
        @update:model-value="(v: boolean) => update({ force: v })"
      />
    </template>

    <!-- RunAction: action picker + JSON arguments -->
    <template v-else-if="editorKind === 'run-action'">
      <div class="exec-editor-row ak-row">
        <ResSelect
          type="Action"
          :selected="(params?.action as string | undefined) ?? ''"
          :disabled="disabled"
          @select="(id: string) => update({ action: id })"
        />
        <Button variant="secondary" :disabled="disabled" @click="openJson">
          {{ t("resources.procedure.editor.argsButton") }}
        </Button>
        <span class="ak-mono exec-editor-pattern">{{
          recordToText(params?.args)
        }}</span>
      </div>
    </template>

    <!-- Fallback: JSON params -->
    <template v-else>
      <div class="exec-editor-row ak-row">
        <code class="exec-editor-pattern">{{ prettyParams }}</code>
        <Button variant="secondary" :disabled="disabled" @click="openJson">
          {{
            disabled
              ? t("resources.procedure.editor.viewParamsJson")
              : t("resources.procedure.editor.paramsJson")
          }}
        </Button>
      </div>
    </template>

    <!-- JSON params dialog -->
    <Modal
      v-model:open="jsonOpen"
      :title="jsonTitle"
      wide
      @update:open="(v: boolean) => !v && (jsonOpen = false)"
    >
      <p class="ak-hint">
        {{ t("resources.procedure.editor.paramsJsonNote") }}
      </p>
      <p v-if="patternOnly" class="ak-hint">
        {{ t("resources.procedure.editor.patternDefault", { noun: batchNoun }) }}
      </p>
      <CodeEditor
        :model-value="jsonText"
        language="json"
        :read-only="disabled"
        :height="320"
        @update:model-value="(v: string) => { jsonText = v; jsonError = ''; }"
      />
      <p v-if="jsonError" class="ak-text-danger ak-small">{{ jsonError }}</p>
      <template #footer>
        <Button variant="secondary" @click="jsonOpen = false">
          {{ t("resources.common.cancel") }}
        </Button>
        <Button v-if="!disabled" @click="commitJson">
          {{ t("resources.procedure.editor.update") }}
        </Button>
      </template>
    </Modal>

    <!-- Run Stack Service dialog -->
    <Modal
      v-model:open="runOpen"
      :title="t('resources.procedure.editor.runStackService')"
      wide
    >
      <div class="exec-editor-form">
        <div class="exec-editor-row ak-row">
          <label class="ak-label">{{ t("resources.procedure.editor.stack") }}</label>
          <ResSelect
            type="Stack"
            :selected="(params?.stack as string | undefined) ?? ''"
            :disabled="disabled"
            @select="onStackSelect"
          />
        </div>
        <div class="exec-editor-row ak-row">
          <label class="ak-label">{{ t("resources.procedure.editor.service") }}</label>
          <select
            v-model="stackService"
            class="ak-select"
            :disabled="disabled"
          >
            <option v-for="entry in stackServices" :key="entry.service" :value="entry.service">
              {{ entry.service }}
            </option>
          </select>
        </div>
        <div class="exec-editor-row ak-row">
          <label class="ak-label">{{ t("resources.procedure.editor.command") }}</label>
          <textarea
            v-model="commandDraft"
            class="ak-textarea"
            rows="2"
            spellcheck="false"
            :placeholder="t('resources.procedure.editor.commandPlaceholder')"
            :disabled="disabled"
          />
          <p class="ak-hint">{{ t("resources.procedure.editor.commandHelp") }}</p>
          <p v-if="commandError" class="ak-text-danger ak-small">{{ commandError }}</p>
          <p v-if="parsedArgs.length" class="ak-hint">
            {{ t("resources.procedure.editor.arguments") }}
            <code v-for="(arg, i) in parsedArgs" :key="i">{{ arg }}</code>
          </p>
        </div>
        <div class="exec-editor-row ak-row">
          <label class="ak-label">{{ t("resources.procedure.editor.workdir") }}</label>
          <input
            v-model="workdir"
            class="ak-input"
            type="text"
            :placeholder="t('resources.procedure.editor.workdirPlaceholder')"
            :disabled="disabled"
          />
        </div>
        <div class="exec-editor-row ak-row">
          <label class="ak-label">{{ t("resources.procedure.editor.user") }}</label>
          <input
            v-model="user"
            class="ak-input"
            type="text"
            :placeholder="t('resources.procedure.editor.userPlaceholder')"
            :disabled="disabled"
          />
        </div>
        <div class="exec-editor-row ak-row">
          <label class="ak-label">{{ t("resources.procedure.editor.entrypoint") }}</label>
          <input
            v-model="entrypoint"
            class="ak-input"
            type="text"
            :placeholder="t('resources.procedure.editor.entrypointPlaceholder')"
            :disabled="disabled"
          />
        </div>
        <div class="exec-editor-row ak-row">
          <label class="ak-label">{{ t("resources.procedure.editor.extraEnv") }}</label>
          <p class="ak-hint">{{ t("resources.procedure.editor.extraEnvHelp") }}</p>
          <CodeEditor
            v-model="envDraft"
            language="key_value"
            :read-only="disabled"
            :height="180"
          />
        </div>
        <div class="exec-editor-row ak-row">
          <label class="ak-label">{{ t("resources.procedure.editor.options") }}</label>
          <Switch v-model="no_tty" :label="t('resources.procedure.editor.noTty')" :disabled="disabled" />
          <Switch v-model="no_deps" :label="t('resources.procedure.editor.noDeps')" :disabled="disabled" />
          <Switch v-model="detach" :label="t('resources.procedure.editor.detach')" :disabled="disabled" />
          <Switch v-model="service_ports" :label="t('resources.procedure.editor.servicePorts')" :disabled="disabled" />
          <Switch v-model="pull" :label="t('resources.procedure.editor.pullImage')" :disabled="disabled" />
        </div>
      </div>
      <template #footer>
        <Button variant="secondary" @click="runOpen = false">
          {{ t("resources.common.cancel") }}
        </Button>
        <Button v-if="!disabled" :disabled="!!commandError" @click="confirmRunEditor">
          {{ t("resources.common.confirm") }}
        </Button>
      </template>
    </Modal>

    <!-- Alert details dialog -->
    <Modal
      v-model:open="detailsOpen"
      :title="t('resources.procedure.editor.alertDetails')"
      wide
    >
      <CodeEditor
        v-model="detailsDraft"
        language="plaintext"
        :read-only="disabled"
        :height="220"
      />
      <template #footer>
        <Button variant="secondary" @click="detailsOpen = false">
          {{ t("resources.common.cancel") }}
        </Button>
        <Button v-if="!disabled" @click="confirmDetails">
          {{ t("resources.common.confirm") }}
        </Button>
      </template>
    </Modal>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Types } from "@/api/komodo-client";
import ResSelect from "./ResPick.vue";
import type { UsableResource } from "@/lib/targets";
import { useRead, useUser } from "@/lib/hooks";
import { parseCommandArgs, textToEnv, envToText } from "@/lib/parse";
import { Button, CodeEditor, Modal, Switch } from "@/ui";
import { useResourceT } from "../resource-kit";

/**
 * The target editor of one `EnabledExecution`.
 *
 * Most executions take their target in one of four shapes, as the official
 * `executions.tsx` table pairs them:
 *   - one resource, picked by a `ResSelect`
 *   - a batch pattern + tags (`Batch*` executions)
 *   - a Stack and some of its services
 *   - a Server and one of its containers
 * plus bespoke editors for `RunAction`, `RunStackService`, `SendAlert`,
 * `Sleep`, `GlobalAutoUpdate` and `RotateCoreKeys`. A type without an
 * editor of its own shows and edits its params as JSON, so nothing in a
 * stage (including a Swarm execution written by a sync or the API) is
 * uneditable.
 */
const props = withDefaults(
  defineProps<{
    type: Types.Execution["type"];
    params?: Record<string, unknown>;
    setParams: (params: Record<string, unknown>) => void;
    disabled?: boolean;
  }>(),
  { params: () => ({}), disabled: false },
);

const t = useResourceT();
const currentUser = useUser();
const admin = computed(() => !!currentUser.data.value?.admin);

/** The Stack's services, when this execution targets one. */
const stackServicesQuery = useRead(
  "ListStackServices",
  () => ({ stack: (props.params?.stack as string | undefined) ?? "" }),
  { enabled: () => !!props.params?.stack },
);
const stackServices = computed(
  () => stackServicesQuery.data.value ?? [],
);

/** Alerts that can be sent to (`SendAlert`). */
const alerterListQuery = useRead("ListAlerters", {});
const alerterList = computed(() => alerterListQuery.data.value ?? []);

function update(patch: Record<string, unknown>) {
  props.setParams({ ...(props.params ?? {}), ...patch });
}

/* ------------------------------------------------------------------ *
 * JSON params dialog
 * ------------------------------------------------------------------ */
const jsonOpen = ref(false);
const jsonText = ref("");
const jsonError = ref("");
/** For a `Batch*` execution the dialog edits its contract (pattern). */
const patternOnly = ref(false);

const jsonTitle = computed(() =>
  patternOnly.value
    ? t("resources.procedure.editor.matchResources", { noun: batchNoun.value })
    : `${props.type} (JSON)`,
);

function openJson() {
  jsonText.value = JSON.stringify(props.params ?? {}, undefined, 2);
  jsonError.value = "";
  patternOnly.value = false;
  jsonOpen.value = true;
}

function openPatternEditor() {
  jsonText.value = JSON.stringify(
    { pattern: batchParams(props.params).pattern },
    undefined,
    2,
  );
  jsonError.value = "";
  patternOnly.value = true;
  jsonOpen.value = true;
}

function commitJson() {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText.value);
  } catch (e) {
    jsonError.value = t("resources.procedure.editor.invalidJson", {
      error: e instanceof Error ? e.message : String(e),
    });
    return;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    jsonError.value = t("resources.procedure.editor.mustBeObject");
    return;
  }
  const next = parsed as Record<string, unknown>;
  if (patternOnly.value) {
    // Keep the tags of the batch execution as they were.
    update({
      pattern: typeof next.pattern === "string" ? next.pattern : "",
    });
  } else {
    props.setParams(next);
  }
  jsonOpen.value = false;
}

/* ------------------------------------------------------------------ *
 * Resource shapes
 * ------------------------------------------------------------------ */
const RESSOURCE_KEY: Partial<Record<Types.Execution["type"], [UsableResource, string]>> = {
  RunProcedure: ["Procedure", "procedure"],
  RunBuild: ["Build", "build"],
  CancelBuild: ["Build", "build"],
  Deploy: ["Deployment", "deployment"],
  CancelDeploy: ["Deployment", "deployment"],
  PullDeployment: ["Deployment", "deployment"],
  StartDeployment: ["Deployment", "deployment"],
  RestartDeployment: ["Deployment", "deployment"],
  PauseDeployment: ["Deployment", "deployment"],
  UnpauseDeployment: ["Deployment", "deployment"],
  StopDeployment: ["Deployment", "deployment"],
  DestroyDeployment: ["Deployment", "deployment"],
  DeployStackIfChanged: ["Stack", "stack"],
  CancelStackDeploy: ["Stack", "stack"],
  CloneRepo: ["Repo", "repo"],
  PullRepo: ["Repo", "repo"],
  BuildRepo: ["Repo", "repo"],
  CancelRepoBuild: ["Repo", "repo"],
  RunSync: ["ResourceSync", "sync"],
  CommitSync: ["ResourceSync", "sync"],
  StartAllContainers: ["Server", "server"],
  RestartAllContainers: ["Server", "server"],
  PauseAllContainers: ["Server", "server"],
  UnpauseAllContainers: ["Server", "server"],
  StopAllContainers: ["Server", "server"],
  PruneContainers: ["Server", "server"],
  PruneNetworks: ["Server", "server"],
  PruneImages: ["Server", "server"],
  PruneVolumes: ["Server", "server"],
  PruneDockerBuilders: ["Server", "server"],
  PruneBuildx: ["Server", "server"],
  PruneSystem: ["Server", "server"],
};

const resourceBinding = computed(() => {
  const [type, key] = RESSOURCE_KEY[props.type] ?? ["Server", "server"];
  return {
    type: type as UsableResource,
    key,
    selected: (props.params?.[key] as string | undefined) ?? "",
  };
});

function setResource(id: string) {
  update({ [resourceBinding.value.key]: id });
}

/* ------------------------------------------------------------------ *
 * Batch
 * ------------------------------------------------------------------ */
function batchParams(
  params: Record<string, unknown> | undefined,
): { pattern: string; tags: string[] } {
  return {
    pattern: (params?.pattern as string | undefined) ?? "",
    tags: (params?.tags as string[] | undefined) ?? [],
  };
}

const batchNoun = computed(() => {
  switch (props.type) {
    case "BatchRunProcedure":
      return "procedures";
    case "BatchRunAction":
      return "actions";
    case "BatchRunBuild":
      return "builds";
    case "BatchDeploy":
    case "BatchDestroyDeployment":
      return "deployments";
    case "BatchDeployStack":
    case "BatchDeployStackIfChanged":
    case "BatchPullStack":
    case "BatchDestroyStack":
      return "stacks";
    case "BatchCloneRepo":
    case "BatchPullRepo":
    case "BatchBuildRepo":
      return "repos";
    default:
      return "resources";
  }
});

/* ------------------------------------------------------------------ *
 * Stack services / containers
 * ------------------------------------------------------------------ */
const selectedService = computed(
  () => (props.params?.service as string | undefined) ?? "",
);

function onStackSelect(id: string) {
  if (id === (props.params?.stack as string | undefined)) return;
  update({ stack: id, services: [], service: "" });
}

function onServiceSelect(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  if ("services" in (props.params ?? {}) || props.type === "RunStackService") {
    update({ service: value, services: value ? [value] : [] });
  } else {
    update({ services: value ? [value] : [] });
  }
}

function onServerSelect(id: string) {
  if (id === (props.params?.server as string | undefined)) return;
  update({ server: id, container: "" });
}

function onContainerInput(event: Event) {
  update({ container: (event.target as HTMLInputElement).value });
}

/* ------------------------------------------------------------------ *
 * Run Stack Service dialog
 * ------------------------------------------------------------------ */
const runOpen = ref(false);
const stackService = ref("");
const commandDraft = ref("");
const workdir = ref("");
const user = ref("");
const entrypoint = ref("");
const envDraft = ref("# VARIABLE = value\n");
const no_tty = ref(false);
const no_deps = ref(false);
const detach = ref(false);
const service_ports = ref(false);
const pull = ref(false);

const parsedCommand = computed(() => parseCommandArgs(commandDraft.value));
const parsedArgs = computed(() => parsedCommand.value.args ?? []);
const commandError = computed(
  () => (parsedCommand.value.error as string | undefined) ?? "",
);

function commandText(command: unknown): string {
  if (!Array.isArray(command)) return "";
  return command.map((part) => JSON.stringify(String(part))).join(" ");
}

function envText(env: unknown): string {
  if (!env || typeof env !== "object" || Array.isArray(env)) {
    return "# VARIABLE = value\n";
  }
  return envToText(env as Record<string, string>);
}

function resetRunDrafts() {
  const p = props.params ?? {};
  stackService.value = (p.service as string | undefined) ?? "";
  commandDraft.value = commandText(p.command);
  workdir.value = (p.workdir as string | undefined) ?? "";
  user.value = (p.user as string | undefined) ?? "";
  entrypoint.value = (p.entrypoint as string | undefined) ?? "";
  envDraft.value = envText(p.env);
  no_tty.value = !!p.no_tty;
  no_deps.value = !!p.no_deps;
  detach.value = !!p.detach;
  service_ports.value = !!p.service_ports;
  pull.value = !!p.pull;
}

watch(
  () => props.params,
  () => {
    if (!runOpen.value) resetRunDrafts();
  },
  { immediate: true, deep: true },
);

function openRunEditor() {
  resetRunDrafts();
  runOpen.value = true;
}

function confirmRunEditor() {
  if (commandError.value) return;
  const vars = textToEnv(envDraft.value).filter((v) => v.variable);
  const env = vars.length
    ? Object.fromEntries(vars.map((v) => [v.variable, v.value]))
    : undefined;
  update({
    service: stackService.value,
    services: stackService.value ? [stackService.value] : [],
    command:
      commandDraft.value === commandText(props.params?.command)
        ? props.params?.command
        : parsedArgs.value.length
          ? parsedArgs.value
          : undefined,
    no_tty: no_tty.value ? true : undefined,
    no_deps: no_deps.value ? true : undefined,
    service_ports: service_ports.value ? true : undefined,
    workdir: workdir.value || undefined,
    user: user.value || undefined,
    entrypoint: entrypoint.value || undefined,
    pull: pull.value ? true : undefined,
    detach: detach.value ? true : undefined,
    env:
      envDraft.value === envText(props.params?.env)
        ? props.params?.env
        : env,
  });
  runOpen.value = false;
}

/* ------------------------------------------------------------------ *
 * SendAlert
 * ------------------------------------------------------------------ */
const severityLevels = Object.values(Types.SeverityLevel);
const alerters = computed(
  () => (props.params?.alerters as string[] | undefined) ?? [],
);
const alertersRequired = computed(
  () => !admin.value && alerters.value.length === 0,
);
const detailsOpen = ref(false);
const detailsDraft = ref("");

function onAlertLevel(event: Event) {
  update({ level: (event.target as HTMLSelectElement).value });
}

function onAlertMessage(event: Event) {
  update({ message: (event.target as HTMLInputElement).value });
}

function toggleAlerter(id: string) {
  const next = alerters.value.includes(id)
    ? alerters.value.filter((a) => a !== id)
    : [...alerters.value, id];
  update({ alerters: next });
}

function openAlertDetails() {
  detailsDraft.value = (props.params?.details as string | undefined) ?? "";
  detailsOpen.value = true;
}

function confirmDetails() {
  update({ details: detailsDraft.value });
  detailsOpen.value = false;
}

/* ------------------------------------------------------------------ *
 * Sleep
 * ------------------------------------------------------------------ */
const sleepMs = computed(() => {
  const raw = Number(props.params?.duration_ms ?? 0);
  return Number.isFinite(raw) ? raw : 0;
});

function setSleepMs(event: Event) {
  const value = Number((event.target as HTMLInputElement).value);
  if (!Number.isFinite(value)) return;
  update({ duration_ms: Math.max(0, Math.trunc(value)) });
}

/* ------------------------------------------------------------------ *
 * Which editor
 * ------------------------------------------------------------------ */
const editorKind = computed(() => {
  if (RESSOURCE_KEY[props.type]) return "resource";
  if (props.type.startsWith("Batch")) return "batch";
  if (
    [
      "DeployStack",
      "PullStack",
      "StartStack",
      "RestartStack",
      "PauseStack",
      "UnpauseStack",
      "StopStack",
      "DestroyStack",
    ].includes(props.type)
  ) {
    return "stack-services";
  }
  if (
    [
      "StartContainer",
      "RestartContainer",
      "PauseContainer",
      "UnpauseContainer",
      "StopContainer",
      "DestroyContainer",
    ].includes(props.type)
  ) {
    return "container";
  }
  switch (props.type) {
    case "RunStackService":
      return "run-stack-service";
    case "SendAlert":
      return "send-alert";
    case "Sleep":
      return "sleep";
    case "GlobalAutoUpdate":
      return "global-auto-update";
    case "RotateCoreKeys":
      return "rotate-core-keys";
    case "RunAction":
      return "run-action";
    default:
      return "json";
  }
});

const prettyParams = computed(() =>
  JSON.stringify(props.params ?? {}, undefined, 2),
);

function recordToText(value: unknown): string {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "{}";
  return JSON.stringify(value, undefined, 2);
}
</script>

<style scoped>
.exec-editor {
  min-width: 0;
}

.exec-editor-row {
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.exec-editor-row > :deep(select),
.exec-editor-row > :deep(input:not([type="checkbox"])),
.exec-editor-row > :deep(textarea) {
  flex: 1 1 180px;
  min-width: 0;
}

.exec-editor-row > :deep(label) {
  flex: 0 0 auto;
}

.exec-editor-pattern {
  flex: 1 1 160px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--ak-muted);
  font-size: var(--ak-fs-small);
}

.exec-editor-level {
  flex: 0 0 110px;
}

.exec-editor-ms {
  flex: 0 0 140px;
}

.exec-editor-check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.exec-editor-form {
  display: grid;
  gap: 10px;
  min-width: 0;
}
</style>