<script setup lang="ts">
/**
 * Swarm Service log panel.
 *
 * Explicit (non-templated) reads of `GetSwarmServiceLog` for the tail and
 * `SearchSwarmServiceLog` once a search term is entered, so the coverage
 * audit and type checker both see the real RPCs. Mirrors the shared
 * `LogSection` shape: stdout/stderr stream switch, tail size, timestamps,
 * invert, live poll and refresh.
 */
import { computed, ref, watch } from "vue";
import { useI18n } from "@/i18n";
import { tf } from "@/lib/i18n-fallback";
import { useRead } from "@/lib/hooks";
import { Types } from "@/api/komodo-client";
import { toast } from "@/lib/toast";
import LogViewer from "@/components/common/LogViewer.vue";
import Segmented from "@/ui/Segmented.vue";
import SectionCard from "@/ui/SectionCard.vue";
import Switch from "@/ui/Switch.vue";

const props = withDefaults(
  defineProps<{
    swarmId: string;
    service: string;
    disabled?: boolean;
    title?: string;
  }>(),
  { disabled: false },
);

const { t } = useI18n();

/** Copy with the inline fallback (the i18n wave owns the dictionary). */
const L = {
  title: () => tf("logs.title", "Logs"),
  stdout: () => tf("logs.stdout", "stdout"),
  stderr: () => tf("logs.stderr", "stderr"),
  stream: () => tf("logs.stream", "Stream"),
  search: () => tf("logs.search", "Search logs"),
  addTerm: () => tf("logs.addTerm", "Add term"),
  removeTerm: () => tf("logs.removeTerm", "Remove term"),
  termDuplicate: () => tf("logs.termDuplicate", "That term is already in the search."),
  invert: () => tf("logs.invert", "Invert"),
  timestamps: () => tf("logs.timestamps", "Timestamps"),
  poll: () => tf("logs.poll", "Live"),
  tail: () => tf("logs.tail", "Tail"),
  lines: (count: string | number) => tf("logs.lines", "{count} lines", { count }),
  unavailable: () => tf("logs.unavailable", "Logs are unavailable for this target."),
};

const timestamps = ref(false);
const poll = ref(false);
const tail = ref("100");
const stream = ref<"stdout" | "stderr">("stdout");
const terms = ref<string[]>([]);
const termDraft = ref("");
const inverted = ref(false);

const tailOptions = [
  { value: "100", label: "100" },
  { value: "500", label: "500" },
  { value: "1000", label: "1000" },
  { value: "5000", label: "5000" },
];

/** Plain tail (no search terms) → `GetSwarmServiceLog`. */
const tailParams = computed(() => ({
  swarm: props.swarmId,
  service: props.service,
  tail: Number(tail.value),
  timestamps: timestamps.value,
  no_task_ids: false,
}));

const tailLog = useRead("GetSwarmServiceLog", tailParams, {
  enabled: computed(
    () => !props.disabled && !!props.swarmId && !!props.service && terms.value.length === 0,
  ),
  refetchInterval: computed(() => (poll.value ? 10_000 : 15_000)),
});

/** Term search → `SearchSwarmServiceLog`. */
const searchLog = useRead(
  "SearchSwarmServiceLog",
  () => ({
    swarm: props.swarmId,
    service: props.service,
    terms: terms.value,
    combinator: Types.SearchCombinator.And,
    invert: inverted.value,
    tail: Number(tail.value),
    timestamps: timestamps.value,
    no_task_ids: false,
  }),
  {
    enabled: computed(
      () => !props.disabled && !!props.swarmId && !!props.service && terms.value.length > 0,
    ),
    refetchInterval: computed(() => (poll.value ? 10_000 : false)),
  },
);

const activeQuery = computed(() => (terms.value.length ? searchLog : tailLog));

const log = computed<{ stdout?: string; stderr?: string }>(
  () => (activeQuery.value.data.value as { stdout?: string; stderr?: string } | undefined) ?? {},
);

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
  { value: "stdout", label: L.stdout() },
  { value: "stderr", label: L.stderr() },
]);

function addTerm() {
  const term = termDraft.value.trim();
  if (!term) return;
  if (terms.value.includes(term)) {
    void toast(L.termDuplicate(), "info");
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

const activeError = computed(
  () =>
    (activeQuery.value.error.value as { result?: { error?: string } } | undefined)
      ?.result?.error ?? "",
);

function refresh() {
  void activeQuery.value.refetch?.();
}

watch(
  () => [props.swarmId, props.service],
  () => {
    terms.value = [];
    termDraft.value = "";
  },
);
</script>

<template>
  <SectionCard :title="title ?? L.title()">
    <template #actions>
      <div v-if="!disabled" class="log-controls">
        <input
          v-model="termDraft"
          class="ak-input is-sm log-search"
          type="text"
          :placeholder="L.search()"
          :aria-label="L.search()"
          @keydown.enter.prevent="addTerm"
        />
        <button class="ak-btn is-sm" type="button" @click="addTerm">
          {{ L.addTerm() }}
        </button>
        <button
          v-for="term in terms"
          :key="term"
          class="ak-btn is-sm is-danger"
          type="button"
          :title="L.removeTerm()"
          @click="removeTerm(term)"
        >
          {{ term }} ×
        </button>
        <button v-if="terms.length" class="ak-btn is-sm is-ghost" type="button" @click="clearSearch">
          {{ t("common.clear") }}
        </button>

        <Segmented
          v-model="stream"
          :options="streamOptions"
          :disabled="streamDisabled"
          :aria-label="L.stream()"
        />

        <Switch v-model="inverted" :label="L.invert()" />
        <Switch v-model="timestamps" :label="L.timestamps()" />
        <Switch v-model="poll" :label="L.poll()" />
        <select v-model="tail" class="ak-select is-sm log-tail" :aria-label="L.tail()">
          <option v-for="option in tailOptions" :key="option.value" :value="option.value">
            {{ L.lines(option.value) }}
          </option>
        </select>
        <button class="ak-btn is-sm is-ghost" type="button" :aria-label="t('common.refresh')" @click="refresh">
          {{ t("common.refresh") }}
        </button>
      </div>
    </template>

    <p v-if="disabled" class="ak-muted ak-small">{{ L.unavailable() }}</p>
    <p v-else-if="activeError && !log.stdout && !log.stderr" class="ak-alert is-danger">
      {{ activeError }}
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
