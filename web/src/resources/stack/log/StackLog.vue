<script setup lang="ts">
/**
 * The Stack's Log tab: `GetStackLog` for the current tail and `SearchStackLog`
 * for the grep terms, with a service filter.
 *
 * Server (Compose) mode: a multi-select of services (none = all) goes into
 * `services`. Swarm mode: one service at a time — a Swarm Stack's log is always
 * one service's, and until one is picked the section is disabled (Core refuses
 * an empty list there).
 *
 * Mirrors `komodo-main/ui/src/resources/stack/log.tsx`.
 */
import { computed, ref, watch } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import { Button, Panel } from "@/ui";
import { useStackListItem, useStackServices } from "../use-stack";

const props = defineProps<{ id: string }>();

const { t } = useI18n();

const stackItem = useStackListItem(() => props.id);
const isSwarm = computed(() => !!stackItem.value?.info.swarm_id);

const services = useStackServices(() => props.id, false);
/** Only a service with a runtime has a log (a just-added one has none). */
const allServices = computed(
  () =>
    services.data.value
      ?.filter((service) => service.container || service.swarm_service)
      .map((service) => service.service) ?? [],
);

const selectedServices = ref<string[]>([]);
const search = ref("");
const terms = ref<string[]>([]);
const invert = ref(false);
const timestamps = ref(false);
const poll = ref(false);
const tail = ref("100");
const stream = ref<"stdout" | "stderr">("stdout");

/** In Swarm mode the one service the log reads; falls back to the first. */
const swarmService = computed(
  () =>
    (selectedServices.value[0] && allServices.value.includes(selectedServices.value[0])
      ? selectedServices.value[0]
      : allServices.value[0]) ?? undefined,
);

const logServices = computed(() =>
  isSwarm.value
    ? swarmService.value
      ? [swarmService.value]
      : []
    : selectedServices.value.filter((service) => allServices.value.includes(service)),
);

const disabled = computed(
  () =>
    (isSwarm.value && !swarmService.value) ||
    stackItem.value?.info.state === Types.StackState.Down ||
    stackItem.value?.info.state === Types.StackState.Unknown,
);
const disabledText = computed(() => {
  if (isSwarm.value && !swarmService.value) {
    return allServices.value.length
      ? t("stacks.log.noServicePicked")
      : services.data.value
        ? t("stacks.log.noServices")
        : t("stacks.log.loadingServices");
  }
  return t("stacks.log.unavailable");
});

const refetchInterval = computed(() => (poll.value && !disabled.value ? 10_000 : undefined));

const logQuery = useRead(
  "GetStackLog",
  () => ({
    stack: props.id,
    services: logServices.value,
    tail: Number(tail.value) || 100,
    timestamps: timestamps.value,
  }),
  {
    enabled: computed(() => !disabled.value && terms.value.length === 0),
    refetchInterval: refetchInterval.value,
  },
);

const searchQuery = useRead(
  "SearchStackLog",
  () => ({
    stack: props.id,
    services: logServices.value,
    terms: terms.value,
    combinator: Types.SearchCombinator.And,
    invert: invert.value,
    timestamps: timestamps.value,
  }),
  {
    enabled: computed(() => !disabled.value && terms.value.length > 0),
    refetchInterval: refetchInterval.value,
  },
);

const active = computed(() => (terms.value.length ? searchQuery : logQuery));
const log = computed(() => active.value.data.value);
const loading = computed(() => active.value.isFetching.value);

watch(terms, () => {
  // A new term switches to the search query; the other one is gated off.
});

const hasStdout = computed(() => !!log.value?.stdout);
const hasStderr = computed(() => !!log.value?.stderr);
const streamSelectDisabled = computed(() => !hasStdout.value || !hasStderr.value);

const shownStream = computed<"stdout" | "stderr">(() =>
  stream.value === "stdout" && !hasStdout.value && hasStderr.value
    ? "stderr"
    : stream.value === "stderr" && !hasStderr.value && hasStdout.value
      ? "stdout"
      : stream.value,
);

const lines = computed(() => log.value?.[shownStream.value] ?? "");

function addTerm() {
  const value = search.value.trim();
  if (!value) return;
  if (terms.value.includes(value)) {
    search.value = "";
    return;
  }
  terms.value = [...terms.value, value];
  search.value = "";
}

function removeTerm(index: number) {
  terms.value = terms.value.filter((_, i) => i !== index);
}

function clearSearch() {
  search.value = "";
  terms.value = [];
}

function toggleService(service: string) {
  if (isSwarm.value) {
    selectedServices.value = [service];
    return;
  }
  selectedServices.value = selectedServices.value.includes(service)
    ? selectedServices.value.filter((s) => s !== service)
    : [...selectedServices.value, service];
}
</script>

<template>
  <Panel :title="t('stacks.log.title')" :subtitle="t('stacks.log.hint')">
    <template #actions>
      <div class="stack-log__toolbar">
        <button
          v-for="term in terms"
          :key="term"
          type="button"
          class="ak-badge is-sm is-danger stack-log__term"
          :title="t('stacks.log.removeTerm')"
          @click="removeTerm(terms.indexOf(term))"
        >
          {{ term }} <span aria-hidden="true">×</span>
        </button>

        <input
          v-model="search"
          class="ak-input"
          type="search"
          :placeholder="t('stacks.log.searchPlaceholder')"
          :aria-label="t('stacks.log.searchPlaceholder')"
          @keydown.enter.prevent="addTerm"
        />

        <Button size="sm" variant="ghost" :disabled="!terms.length" @click="clearSearch">
          {{ t("common.clear") }}
        </Button>

        <Button size="sm" :disabled="loading" @click="active.refetch()">
          {{ loading ? t("common.loading") : t("common.refresh") }}
        </Button>
      </div>
    </template>

    <p v-if="disabled" class="ak-small ak-muted">{{ disabledText }}</p>

    <template v-else>
      <div class="stack-log__controls">
        <div class="stack-log__services">
          <span class="ak-small ak-muted">{{ t("stacks.log.services") }}</span>
          <button
            v-for="service in allServices"
            :key="service"
            type="button"
            class="ak-badge is-sm"
            :class="{ 'is-primary': logServices.includes(service) }"
            :aria-pressed="logServices.includes(service)"
            @click="toggleService(service)"
          >
            {{ service }}
          </button>
          <span v-if="!allServices.length" class="ak-small ak-muted">{{ t("stacks.log.noServices") }}</span>
        </div>

        <label class="ak-check stack-log__check">
          <input v-model="invert" class="ak-checkbox" type="checkbox" />
          {{ t("stacks.log.invert") }}
        </label>

        <div class="ak-segmented" role="group" :aria-label="t('stacks.log.stream')">
          <button
            type="button"
            :class="{ 'is-active': shownStream === 'stdout' }"
            :disabled="streamSelectDisabled && !hasStdout"
            @click="stream = 'stdout'"
          >
            stdout
          </button>
          <button
            type="button"
            :class="{ 'is-active': shownStream === 'stderr' }"
            :disabled="streamSelectDisabled && !hasStderr"
            @click="stream = 'stderr'"
          >
            stderr
          </button>
        </div>

        <label class="ak-check stack-log__check">
          <input v-model="timestamps" class="ak-checkbox" type="checkbox" />
          {{ t("stacks.log.timestamps") }}
        </label>

        <label class="ak-check stack-log__check">
          <input v-model="poll" class="ak-checkbox" type="checkbox" />
          {{ t("stacks.log.poll") }}
        </label>

        <select v-model="tail" class="ak-select" :aria-label="t('stacks.log.tail')">
          <option value="100">100 lines</option>
          <option value="500">500 lines</option>
          <option value="1000">1000 lines</option>
          <option value="5000">5000 lines</option>
        </select>
      </div>

      <pre class="stack-log__viewer ak-scroll" :aria-label="t('stacks.log.title')">{{
        lines || t("stacks.log.empty")
      }}</pre>
    </template>
  </Panel>
</template>

<style scoped>
.stack-log__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.stack-log__toolbar .ak-input {
  width: 200px;
}

.stack-log__term {
  cursor: pointer;
}

.stack-log__controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 8px 0 12px;
}

.stack-log__services {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.stack-log__services .ak-badge {
  cursor: pointer;
  border: 1px solid var(--border);
  background: var(--panel);
  color: var(--text-2);
}

.stack-log__services .ak-badge.is-primary {
  background: var(--accent-weak);
  border-color: var(--accent);
  color: var(--accent-text);
}

.stack-log__check {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  color: var(--text-2);
}

.stack-log__viewer {
  margin: 0;
  padding: 12px;
  min-height: 320px;
  max-height: 620px;
  overflow: auto;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--panel-2);
  font-family: var(--mono);
  font-size: 12.5px;
  line-height: 1.55;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
</style>
