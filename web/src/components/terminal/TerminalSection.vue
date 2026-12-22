<script setup lang="ts">
/**
 * Embeddable multi-tab terminal panel for a Server, Container, Stack
 * Service or Deployment target.
 *
 * Lists the target's terminals (polled every 5s), lets the operator
 * create more (`NewTerminalMenu`), switch tabs, reconnect, delete, and
 * open the terminal as a dedicated full page.
 *
 * Ported from `komodo-main/ui/src/components/terminal/section.tsx`.
 */
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { RouterLink } from "vue-router";
import { RefreshCw, Trash2, ExternalLink, Terminal as TerminalIcon, Zap } from "@/ui/ak-icons";
import type { Types } from "@/api/komodo-client";
import { useRead, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { terminalLink } from "@/lib/links";
import { tf } from "@/lib/i18n-fallback";
import { useI18n } from "@/i18n";
import Button from "@/ui/Button.vue";
import IconBtn from "@/ui/IconBtn.vue";
import SectionCard from "@/ui/SectionCard.vue";
import TargetTerminal from "./TargetTerminal.vue";
import NewTerminalMenu from "./NewTerminalMenu.vue";
import QuickExecModal from "./QuickExecModal.vue";
import type { QuickExecKind } from "./quick-exec";
import { sessionStorageKey, readSessionValue, writeSessionValue } from "./session";

const props = defineProps<{
  target: Types.TerminalTarget;
  /** Stack services available as new terminal targets. */
  services?: string[];
  title?: string;
}>();

const { t } = useI18n();

const { data: terminalsData, refetch: refetchTerminals } = useRead(
  "ListTerminals",
  () => ({ target: props.target, limit: 0 }),
  { refetchInterval: 5_000 },
);

const terminals = computed<Types.Terminal[]>(() => terminalsData.value ?? []);

const { mutateAsync: deleteTerminal } = useWrite("DeleteTerminal", {
  onSuccess: () => {
    toast(t("terminals.deleted"), "success");
  },
});

const storageKey = computed(() => sessionStorageKey(props.target));
const selectedName = ref<string | undefined>(
  readSessionValue(storageKey.value)?.selected,
);

// Re-seed when the target (and therefore the session key) changes.
watch(storageKey, (key) => {
  selectedName.value = readSessionValue(key)?.selected;
});

// Persist the choice for this browser tab under the target.
watch(selectedName, (next) => {
  writeSessionValue(storageKey.value, { selected: next });
});

const selected = computed(() => selectedName.value ?? terminals.value[0]?.name);

const reconnectCounter = ref(0);

/** Quick Exec dialog: pre-seeded from the panel's own target. */
const quickExecOpen = ref(false);
const quickExecKind = computed<QuickExecKind>(() => {
  switch (props.target.type) {
    case "Server":
      return "ServerTerminal";
    case "Container":
      return "ContainerTerminal";
    case "Deployment":
      return "DeploymentTerminal";
    case "Stack":
      return props.services?.length ? "StackServiceTerminal" : "StackExec";
    default:
      return "ServerTerminal";
  }
});
const quickExecServer = computed(() =>
  props.target.type === "Server"
    ? (props.target.params.server ?? "")
    : props.target.type === "Container"
      ? props.target.params.server
      : "",
);
const quickExecContainer = computed(() =>
  props.target.type === "Container" ? props.target.params.container : "",
);
const quickExecDeployment = computed(() =>
  props.target.type === "Deployment" ? props.target.params.deployment : "",
);
const quickExecStack = computed(() =>
  props.target.type === "Stack" ? props.target.params.stack : "",
);
const quickExecService = computed(() =>
  props.target.type === "Stack" ? (props.target.params.service ?? "") : "",
);

function triggerReconnect() {
  reconnectCounter.value += 1;
}

function selectTerminal(name: string) {
  selectedName.value = name;
}

async function removeTerminal(
  terminal: string,
  responseTarget: Types.TerminalTarget,
) {
  await deleteTerminal({
    target: props.target.type === "Server" ? props.target : responseTarget,
    terminal,
  });
  void refetchTerminals();
  if (selected.value === terminal) {
    selectedName.value = undefined;
  }
}

function onCreated(name: string) {
  void refetchTerminals();
  selectedName.value = name;
}

function targetPath(terminal: Types.Terminal): string {
  return terminalLink({ target: terminal.target, name: terminal.name });
}

onBeforeUnmount(() => {
  // Nothing to tear down: XTermView closes its socket on unmount.
});
</script>

<template>
  <SectionCard :title="title ?? t('terminals.terminal')">
    <template #icon>
      <TerminalIcon :size="16" />
    </template>

    <div class="terminal-section-toolbar">
      <div v-if="terminals.length" class="terminal-tabs" role="tablist">
        <button
          v-for="item in terminals"
          :key="item.name"
          type="button"
          role="tab"
          class="terminal-tab"
          :class="{ active: item.name === selected }"
          :aria-selected="item.name === selected"
          @click="selectTerminal(item.name)"
        >
          <span v-if="item.name === selected" class="terminal-dot" aria-hidden="true" />
          <strong>{{ item.name }}</strong>
          <span class="ak-muted">{{ Math.round(item.stored_size_kb) }} KiB</span>
          <IconBtn
            :label="t('terminals.delete')"
            size="sm"
            danger
            @click.stop="removeTerminal(item.name, item.target)"
          >
            <Trash2 :size="13" />
          </IconBtn>
        </button>
      </div>

      <div class="terminal-section-actions">
        <Button
          size="sm"
          variant="primary"
          :title="tf('quickExec.open', 'Quick exec')"
          @click="quickExecOpen = true"
        >
          <Zap :size="14" />
          {{ tf("quickExec.open", "Quick exec") }}
        </Button>
        <NewTerminalMenu
          :target="target"
          :existing-terminals="terminals.map((item) => item.name)"
          :services="services"
          @created="onCreated"
          @refresh="refetchTerminals"
        />
        <Button
          v-if="terminals.length"
          size="sm"
          @click="triggerReconnect"
        >
          <RefreshCw :size="14" />
          {{ t("terminals.reconnect") }}
        </Button>
        <RouterLink
          v-if="selected"
          class="ak-btn is-sm ak-link"
          :to="targetPath({ name: selected, target } as Types.Terminal)"
        >
          <ExternalLink :size="14" />
          {{ t("terminals.open") }}
        </RouterLink>
      </div>
    </div>

    <div v-if="terminals.length" class="terminal-section-body">
      <TargetTerminal
        v-for="item in terminals"
        :key="item.name"
        :terminal="item.name"
        :target="target.type === 'Server' ? target : item.target"
        :selected="selected === item.name"
        :reconnect="reconnectCounter > 0"
      />
    </div>

    <div v-else-if="terminalsData" class="ak-empty">
      <div class="ak-empty-icon">
        <TerminalIcon :size="22" />
      </div>
      <strong>{{ t("terminals.noTerminals") }}</strong>
      <span>{{ t("terminals.noTerminalsHint") }}</span>
    </div>

    <QuickExecModal
      v-model:open="quickExecOpen"
      :kind="quickExecKind"
      :server="quickExecServer"
      :container="quickExecContainer"
      :deployment="quickExecDeployment"
      :stack="quickExecStack"
      :service="quickExecService"
    />
  </SectionCard>
</template>

<style scoped>
.terminal-section-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}

.terminal-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}

.terminal-tab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
  min-width: 0;
  padding: 5px 10px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--panel-2);
  color: var(--text);
  font-size: 13px;
  cursor: pointer;
  transition: border-color 140ms ease, background 140ms ease;
}

.terminal-tab:hover {
  background: var(--hover);
}

.terminal-tab.active {
  border-color: var(--accent);
  background: var(--accent-weak);
}

.terminal-dot {
  width: 8px;
  height: 8px;
  flex: none;
  border-radius: 999px;
  background: var(--ok);
}

.terminal-section-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.terminal-section-body {
  display: grid;
  gap: 8px;
  min-width: 0;
}

.terminal-section-body :deep(.terminal-frame) {
  min-height: 320px;
  height: max(240px, calc(100vh - 340px));
}
</style>
