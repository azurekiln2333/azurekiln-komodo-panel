<script setup lang="ts">
/**
 * Dedicated terminal page — serves all three Komodo terminal routes:
 *
 *   `/:type/:id/terminal/:terminal`
 *   `/:type/:id/service/:service/terminal/:terminal`
 *   `/:type/:id/container/:container/terminal/:terminal`
 *
 * Ported from `komodo-main/ui/src/pages/terminal.tsx`, plus an optional
 * streaming command drawer that runs a one-off command through Core's
 * `execute_terminal` stream (`__KOMODO_EXIT_CODE:` terminated).
 */
import { computed, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { Play, Terminal as TerminalIcon, X, RotateCcw } from "@/ui/ak-icons";
import type { Types } from "@/api/komodo-client";
import { komodoClient, useRead, useSetTitle } from "@/lib/hooks";
import { containerLink, stackServiceLink } from "@/lib/links";
import { useI18n } from "@/i18n";
import PageFrame from "@/ui/PageFrame.vue";
import Button from "@/ui/Button.vue";
import Breadcrumbs from "@/ui/Breadcrumbs.vue";
import EntityPage from "@/ui/EntityPage.vue";
import EntityHeader from "@/ui/EntityHeader.vue";
import SectionCard from "@/ui/SectionCard.vue";
import { RouterLink } from "vue-router";
import TargetTerminal from "@/components/terminal/TargetTerminal.vue";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import ResourceNotFound from "@/resources/shared/ResourceNotFound.vue";
import DeleteTerminal from "./DeleteTerminal.vue";

const { t } = useI18n();
const route = useRoute();

const type = computed(() => String(route.params.type ?? ""));
const id = computed(() => String(route.params.id ?? ""));
const terminal = computed(() => String(route.params.terminal ?? ""));
const container = computed(() =>
  route.params.container ? String(route.params.container) : undefined,
);
const service = computed(() =>
  route.params.service ? String(route.params.service) : undefined,
);

const supported = computed(
  () =>
    type.value === "servers" ||
    type.value === "stacks" ||
    type.value === "deployments",
);

const target = computed<Types.TerminalTarget | undefined>(() => {
  switch (type.value) {
    case "servers":
      return container.value
        ? {
            type: "Container",
            params: { server: id.value, container: container.value },
          }
        : { type: "Server", params: { server: id.value } };
    case "stacks":
      return service.value
        ? {
            type: "Stack",
            params: { stack: id.value, service: service.value },
          }
        : undefined;
    case "deployments":
      return { type: "Deployment", params: { deployment: id.value } };
    default:
      return undefined;
  }
});

// Resource name for the header + document title.
const serversQuery = useRead(
  "ListServers",
  { query: { names: [id.value] } },
  { enabled: type.value === "servers" },
);
const stacksQuery = useRead(
  "ListStacks",
  { query: { names: [id.value] } },
  { enabled: type.value === "stacks" },
);
const deploymentsQuery = useRead(
  "ListDeployments",
  { query: { names: [id.value] } },
  { enabled: type.value === "deployments" },
);

const resourceName = computed(() => {
  const list =
    serversQuery.data.value ??
    stacksQuery.data.value ??
    deploymentsQuery.data.value ??
    [];
  return list[0]?.name ?? id.value;
});

useSetTitle(
  computed(() => `${resourceName.value} | ${terminal.value}`),
);

const reconnectCounter = ref(0);
const clearCounter = ref(0);

function reconnect() {
  reconnectCounter.value += 1;
}
function clearTerminal() {
  clearCounter.value += 1;
  void komodoClient();
}

// ── Optional streaming command drawer ──────────────────────────────
const commandOpen = ref(false);
const command = ref("");
const output = ref<string[]>([]);
const running = ref(false);
const exitCode = ref<string | undefined>(undefined);

async function runCommand() {
  if (!target.value || !command.value.trim() || running.value) return;
  running.value = true;
  exitCode.value = undefined;
  output.value = [];
  try {
    await komodoClient().execute_terminal(
      {
        target: target.value,
        terminal: terminal.value,
        command: command.value,
      },
      {
        onLine: (line) => {
          output.value = [...output.value, line];
        },
        onFinish: (code) => {
          exitCode.value = code;
        },
      },
    );
  } finally {
    running.value = false;
  }
}

function closeCommand() {
  commandOpen.value = false;
  command.value = "";
  output.value = [];
  exitCode.value = undefined;
}

watch(target, () => closeCommand());

// Parent breadcrumbs (link back to the resource).
const parentLink = computed(() => {
  switch (type.value) {
    case "servers":
      return container.value
        ? containerLink(id.value, container.value)
        : `/servers/${id.value}`;
    case "stacks":
      return service.value
        ? stackServiceLink(id.value, service.value)
        : `/stacks/${id.value}`;
    case "deployments":
      return `/deployments/${id.value}`;
    default:
      return "/terminals";
  }
});

const crumbs = computed(() => [
  { label: t("nav.terminals"), to: "/terminals" },
  { label: resourceName.value, to: parentLink.value },
  { label: terminal.value },
]);
</script>

<template>
  <ResourceNotFound v-if="!supported" :type="undefined" />

  <PageFrame v-else-if="!target">
    <p class="ak-muted">{{ t("terminals.missingService") }}</p>
  </PageFrame>

  <PageFrame v-else>
    <template #breadcrumbs>
      <Breadcrumbs :crumbs="crumbs" />
    </template>

    <EntityPage>
      <template #header>
        <EntityHeader :title="terminal">
          <template #icon>
            <TerminalIcon :size="18" />
          </template>
          <template #eyebrow>
            <span class="ak-small ak-muted">{{ t("terminals.terminal") }}</span>
          </template>
          <template #subtitle>
            <span class="term-target">
              <ResourceLink
                v-if="type === 'servers' && !container"
                type="Server"
                :id="id"
              />
              <RouterLink v-else-if="type === 'servers'" :to="parentLink" class="ak-link">
                {{ container }}
              </RouterLink>
              <ResourceLink v-else-if="type === 'stacks'" type="Stack" :id="id" />
              <ResourceLink
                v-else-if="type === 'deployments'"
                type="Deployment"
                :id="id"
              />
              <template v-if="service">
                <span class="sep">/</span>
                <span>{{ service }}</span>
              </template>
            </span>
          </template>
          <template #badges>
            <span class="term-badge">{{ t("terminals.connected") }}</span>
          </template>
          <template #actions>
            <Button size="sm" @click="commandOpen = !commandOpen">
              <Play :size="13" />
              {{ t("terminals.executeCommand") }}
            </Button>
            <Button size="sm" @click="reconnect">
              <RotateCcw :size="13" />
              {{ t("terminals.reconnect") }}
            </Button>
            <Button size="sm" @click="clearTerminal">
              <X :size="13" />
              {{ t("common.clear") }}
            </Button>
            <DeleteTerminal
              :target="target"
              :terminal="terminal"
              @deleted="$router.push('/terminals')"
            />
          </template>
        </EntityHeader>
      </template>

      <div class="terminal-page-body">
        <TargetTerminal
          :terminal="terminal"
          :target="target"
          :selected="true"
          :reconnect="reconnectCounter > 0"
          :clear="clearCounter > 0"
        />

        <SectionCard
          v-if="commandOpen"
          :title="t('terminals.executeCommand')"
          :loading="running"
        >
          <template #icon>
            <Play :size="15" />
          </template>
          <template #actions>
            <Button size="sm" :disabled="running || !command.trim()" @click="runCommand">
              <Play :size="13" />
              {{ t("common.run") }}
            </Button>
            <Button size="sm" @click="closeCommand">
              <X :size="13" />
              {{ t("common.close") }}
            </Button>
          </template>

          <div class="command-runner">
            <input
              v-model="command"
              class="ak-input is-mono"
              type="text"
              autocomplete="off"
              spellcheck="false"
              :placeholder="t('terminals.commandPlaceholder')"
              @keydown.enter.prevent="runCommand"
            />
            <div class="ak-log-viewer">
              <div class="ak-log-scroll">
                <pre v-if="output.length">{{ output.join("\n") }}</pre>
                <p v-else class="ak-log-empty">
                  {{ t("terminals.commandEmpty") }}
                </p>
              </div>
            </div>
            <p v-if="exitCode !== undefined" class="ak-small ak-muted">
              {{ t("terminals.exitCode", { code: exitCode }) }}
            </p>
          </div>
        </SectionCard>
      </div>
    </EntityPage>
  </PageFrame>
</template>

<style scoped>
.terminal-page-body {
  display: grid;
  gap: 16px;
  min-width: 0;
}

.terminal-page-body :deep(.terminal-frame) {
  height: max(320px, calc(100vh - 300px));
}

.term-target {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  min-width: 0;
}

.term-badge {
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--ok-weak);
  color: var(--ok);
  font-size: 11px;
  font-weight: 600;
}

.sep {
  color: var(--faint);
}

.command-runner {
  display: grid;
  gap: 10px;
}
</style>
