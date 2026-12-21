<script setup lang="ts">
/**
 * "New" button of an embedded `TerminalSection`.
 *
 * Two-step picker, like `komodo-main/ui/src/components/terminal/new.tsx`:
 *  1. (Stack targets only) pick the service to open the shell in;
 *  2. pick the init command (`sh`, `bash`, `attach`, ...) or type a custom
 *     one — custom commands are remembered per user via `useLocalDraft`
 *     (a command line is where credentials get pasted).
 */
import { computed, ref } from "vue";
import { Terminal as TerminalIcon, Plus, X } from "@/ui/ak-icons";
import { Types } from "@/api/komodo-client";
import { useLocalDraft, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { nextTerminalName } from "@/lib/links";
import { useI18n } from "@/i18n";
import Button from "@/ui/Button.vue";
import { filterOptions } from "@/components/terminal/filter";

const props = defineProps<{
  target: Types.TerminalTarget;
  existingTerminals: string[] | undefined;
  services?: string[];
}>();

const emit = defineEmits<{
  (e: "created", name: string): void;
  (e: "refresh"): void;
}>();

const { t } = useI18n();

const BASE_COMMANDS = ["sh", "bash"];

const isServer = computed(() => props.target.type === "Server");
const defaultCommands = computed(() =>
  isServer.value ? BASE_COMMANDS : [...BASE_COMMANDS, "attach"],
);

const { draft: commands, setDraft: setCommands } = useLocalDraft<string[]>({
  key: isServer.value ? "server-commands-v2" : "container-commands-v2",
  defaultValue: defaultCommands.value,
});

const open = ref(false);
const service = ref<string | undefined>(undefined);
const search = ref("");

const { mutateAsync: createTerminal, isPending } = useWrite("CreateTerminal", {
  onSuccess: () => {
    toast(t("terminals.created"), "success");
  },
});

const filtered = computed(() =>
  filterOptions(commands.value, search.value, (item) => item),
);

function toggle() {
  open.value = !open.value;
  if (!open.value) {
    service.value = undefined;
    search.value = "";
  }
}

async function create(command: string | undefined) {
  if (!props.existingTerminals) return;
  const name = nextTerminalName(
    command,
    service.value,
    props.existingTerminals,
  );
  await createTerminal({
    // Only Stack targets are given services to choose from.
    target:
      service.value && props.target.type === "Stack"
        ? { ...props.target, params: { ...props.target.params, service: service.value } }
        : props.target,
    name,
    command,
    mode:
      !isServer.value && !command
        ? Types.ContainerTerminalMode.Attach
        : Types.ContainerTerminalMode.Exec,
  });
  emit("refresh");
  open.value = false;
  service.value = undefined;
  search.value = "";
  // Give Core a beat to register the terminal before selecting it.
  setTimeout(() => emit("created", name), 100);
}

function pickService(next: string) {
  service.value = next;
  search.value = "";
}

function pickCommand(command: string) {
  if (props.services && !service.value) return;
  if (command === "Default") {
    void create(undefined);
    return;
  }
  if (command === "attach" && !isServer.value) {
    void create(undefined);
    return;
  }
  if (command === "Custom") {
    if (!search.value || commands.value.includes(search.value)) return;
    setCommands([...commands.value, search.value]);
    const value = search.value;
    search.value = "";
    void create(value);
    return;
  }
  void create(command);
}

function removeCommand(command: string) {
  setCommands(commands.value.filter((c) => c !== command));
}

const pickingService = computed(() => !!props.services && !service.value);
const canCreateCustom = computed(
  () => !!search.value && !commands.value.includes(search.value),
);
</script>

<template>
  <div class="new-terminal">
    <Button size="sm" :disabled="isPending" @click="toggle">
      <Plus :size="14" />
      {{ t("terminals.new") }}
    </Button>

    <div v-if="open" class="new-terminal-pop">
      <div class="new-terminal-search">
        <input
          v-model="search"
          class="ak-input"
          type="text"
          :placeholder="pickingService ? t('terminals.service') : t('terminals.initPrompt')"
          @keydown.enter.prevent="pickCommand(search)"
        />
      </div>

      <ul class="new-terminal-options">
        <template v-if="pickingService">
          <li v-for="item in services" :key="item">
            <button type="button" class="new-terminal-option" @click="pickService(item)">
              {{ item }}
            </button>
          </li>
        </template>

        <template v-else>
          <li v-if="isServer && !search">
            <button type="button" class="new-terminal-option" @click="pickCommand('Default')">
              {{ t("terminals.shellPlaceholder") }}
            </button>
          </li>
          <li v-for="command in filtered" :key="command">
            <span class="new-terminal-option">
              <button type="button" class="link-btn" @click="pickCommand(command)">
                {{ command }}
              </button>
              <button
                v-if="!defaultCommands.includes(command)"
                type="button"
                class="remove-btn"
                :aria-label="t('common.remove')"
                :title="t('common.remove')"
                @click="removeCommand(command)"
              >
                <X :size="12" />
              </button>
            </span>
          </li>
          <li v-if="canCreateCustom">
            <button type="button" class="new-terminal-option" @click="pickCommand('Custom')">
              <TerminalIcon :size="13" />
              {{ search }}
            </button>
          </li>
        </template>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.new-terminal {
  position: relative;
}

.new-terminal-pop {
  position: absolute;
  z-index: 30;
  top: calc(100% + 6px);
  left: 0;
  min-width: 220px;
  padding: 8px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--panel);
  box-shadow: var(--shadow-lg, 0 12px 32px rgb(15 23 42 / 18%));
  animation: dropdown-pop-in 140ms cubic-bezier(0.22, 1, 0.36, 1);
}

.new-terminal-search {
  padding-bottom: 6px;
}

.new-terminal-search .ak-input {
  width: 100%;
}

.new-terminal-options {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 2px;
  max-height: 240px;
  overflow: auto;
}

.new-terminal-option {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 6px 8px;
  border: 0;
  border-radius: var(--radius-xs);
  background: transparent;
  color: var(--text);
  font: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.new-terminal-option:hover {
  background: var(--hover);
}

.new-terminal-option .link-btn {
  flex: 1 1 auto;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.remove-btn {
  display: inline-flex;
  padding: 2px;
  border: 0;
  border-radius: var(--radius-xs);
  background: transparent;
  color: var(--muted);
  cursor: pointer;
}

.remove-btn:hover {
  color: var(--danger);
    background: var(--danger-weak);
}

@keyframes dropdown-pop-in {
  from {
    opacity: 0;
    transform: scale(0.96) translateY(-4px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .new-terminal-pop {
    animation: none;
  }
}
</style>
