<script setup lang="ts">
/**
 * Container / Swarm-service / Deployment log section.
 *
 * One section shape for all three log targets: stream switch (stdout/stderr,
 * auto-picking whichever exists), tail size, timestamps, poll, and a
 * term-search that hits `Search<Type>Log` when terms are present. Unavailable
 * logs (a stack service that is not running) render the disabled text instead
 * of an empty viewer, so "no logs" is never ambiguous.
 */
import { computed, ref, watch } from "vue";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import LogViewer from "./LogViewer.vue";
import Segmented from "@/ui/Segmented.vue";
import SectionCard from "@/ui/SectionCard.vue";
import Switch from "@/ui/Switch.vue";

export type LogTarget =
  | { type: "Container"; serverId: string; container: string }
  | { type: "SwarmService"; swarmId: string; service: string }
  | { type: "Deployment"; deploymentId: string }
  | { type: "Stack"; stackId: string; services: string[] };

const props = withDefaults(
  defineProps<{
    target: LogTarget;
    disabled?: boolean;
    disabledText?: string;
    title?: string;
  }>(),
  { disabled: false },
);

const { t } = useI18n();

function unwrap<T>(value: unknown): T | undefined {
  return (value && typeof value === "object" && "value" in value
    ? (value as { value: T }).value
    : value) as T | undefined;
}

function targetParams(target: LogTarget): Record<string, unknown> {
  switch (target.type) {
    case "Container":
      return { server: target.serverId, container: target.container };
    case "SwarmService":
      return { swarm: target.swarmId, service: target.service };
    case "Deployment":
      return { deployment: target.deploymentId };
    case "Stack":
      return { stack: target.stackId, services: target.services };
  }
}

const timestamps = ref(false);
const poll = ref(false);
const tail = ref("100");
const stream = ref<"stdout" | "stderr">("stdout");
const terms = ref<string[]>([]);
const termDraft = ref("");
const inverted = ref(false);

const logReadType = computed(() =>
  terms.value.length
    ? `Search${props.target.type}Log`
    : `Get${props.target.type}Log`,
) as unknown as { value: string };

const logQuery = useRead(
  logReadType.value as never,
  {
    ...targetParams(props.target),
    timestamps: timestamps.value,
    tail: Number(tail.value),
    ...(terms.value.length
      ? {
          terms: terms.value,
          combinator: "And",
          invert: inverted.value,
        }
      : {}),
  } as never,
  { enabled: !props.disabled, refetchInterval: poll.value ? 10_000 : undefined },
) as unknown as { data?: unknown; isPending?: unknown };

interface LogResult {
  stdout?: string;
  stderr?: string;
}

const log = computed<LogResult>(() => unwrap<LogResult>(logQuery.data) ?? {});

const hasStdout = computed(() => !!log.value.stdout);
const hasStderr = computed(() => !!log.value.stderr);

/** Follow the stream that actually has output. */
const activeStream = computed<"stdout" | "stderr">(() => {
  if (stream.value === "stdout" && !hasStdout.value && hasStderr.value) return "stderr";
  if (stream.value === "stderr" && !hasStderr.value && hasStdout.value) return "stdout";
  return stream.value;
});

const streamDisabled = computed(() => !hasStdout.value || !hasStderr.value);

const streamOptions = computed(() => [
  { value: "stdout", label: t("logs.stdout") },
  { value: "stderr", label: t("logs.stderr") },
]);

const tailOptions = [
  { value: "100", label: "100" },
  { value: "500", label: "500" },
  { value: "1000", label: "1000" },
  { value: "5000", label: "5000" },
];

function addTerm() {
  const term = termDraft.value.trim();
  if (!term) return;
  if (terms.value.includes(term)) {
    void toast(t("logs.termDuplicate"), "info");
    termDraft.value = "";
    return;
  }
  terms.value = [...terms.value, term];
  termDraft.value = "";
}

function removeTerm(term: string) {
  terms.value = terms.value.filter((item) => item !== term);
}

function clearSearch() {
  termDraft.value = "";
  terms.value = [];
}

watch(
  () => props.target,
  () => {
    terms.value = [];
    termDraft.value = "";
  },
  { deep: true },
);
</script>

<template>
  <SectionCard :title="title ?? t('logs.title')">
    <template #actions>
      <div v-if="!disabled" class="log-controls">
        <input
          v-model="termDraft"
          class="ak-input is-sm log-search"
          type="text"
          :placeholder="t('logs.search')"
          :aria-label="t('logs.search')"
          @keydown.enter.prevent="addTerm"
        />

        <button class="ak-btn is-sm" type="button" @click="addTerm">
          {{ t("logs.addTerm") }}
        </button>

        <button
          v-for="term in terms"
          :key="term"
          class="ak-btn is-sm is-danger"
          type="button"
          :title="t('logs.removeTerm')"
          @click="removeTerm(term)"
        >
          {{ term }} ×
        </button>

        <button
          v-if="terms.length"
          class="ak-btn is-sm is-ghost"
          type="button"
          @click="clearSearch"
        >
          {{ t("common.clear") }}
        </button>

        <Segmented
          v-model="stream"
          :options="streamOptions"
          :disabled="streamDisabled"
          :aria-label="t('logs.stream')"
        />

        <Switch v-model="inverted" :label="t('logs.invert')" />
        <Switch v-model="timestamps" :label="t('logs.timestamps')" />
        <Switch v-model="poll" :label="t('logs.poll')" />

        <select v-model="tail" class="ak-select is-sm log-tail" :aria-label="t('logs.tail')">
          <option v-for="option in tailOptions" :key="option.value" :value="option.value">
            {{ t("logs.lines", { count: option.value }) }}
          </option>
        </select>
      </div>
    </template>

    <p v-if="disabled" class="ak-muted ak-small">
      {{ disabledText ?? t("logs.unavailable") }}
    </p>
    <LogViewer v-else :log="log[activeStream]" />
  </SectionCard>
</template>

<style scoped>
.log-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.log-search {
  width: 180px;
}

.log-tail {
  width: 120px;
}
</style>
