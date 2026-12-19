<script setup lang="ts">
/**
 * Deployment logs: the log tail (`GetDeploymentLog`) and a grep search
 * (`SearchDeploymentLog`: terms + AND/OR combinator + invert), rendered with
 * the shared `LogViewer`.
 *
 * Mirrors the `Log` tab of `komodo-main/ui/src/resources/deployment/tabs.tsx`
 * and the `LogSection` semantics (tail size, timestamps, refresh).
 */
import { computed, ref } from "vue";
import { RefreshCcw, Search } from "lucide-vue-next";
import { Types } from "@/api/komodo-client";
import { useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { Button, EmptyState } from "@/ui";
import LogViewer from "@/components/common/LogViewer.vue";

const props = withDefaults(
  defineProps<{
    deploymentId: string;
    disabled?: boolean;
  }>(),
  { disabled: false },
);

const { t } = useI18n();

const tailOptions = [100, 500, 1000, 5000];
const tail = ref(100);
const timestamps = ref(false);
const terms = ref("");
const combinator = ref<Types.SearchCombinator>(Types.SearchCombinator.And);
const invert = ref(false);

const searchTerms = computed(() =>
  terms.value
    .split(/\s+/)
    .map((term) => term.trim())
    .filter(Boolean),
);
const searching = computed(() => searchTerms.value.length > 0);

const logTail = useRead(
  "GetDeploymentLog",
  () => ({ deployment: props.deploymentId, tail: tail.value, timestamps: timestamps.value }),
  { enabled: computed(() => !props.disabled && !searching.value) },
);

const logSearch = useRead(
  "SearchDeploymentLog",
  () => ({
    deployment: props.deploymentId,
    terms: searchTerms.value,
    combinator: combinator.value,
    invert: invert.value,
    timestamps: timestamps.value,
  }),
  { enabled: computed(() => !props.disabled && searching.value) },
);

const log = computed(() => (searching.value ? logSearch.data.value : logTail.data.value));

/** The stdout stream of the log tail / search (stderr is shown in the toggle). */
const stream = ref<"stdout" | "stderr">("stdout");
const stdout = computed(() => log.value?.stdout ?? "");
const stderr = computed(() => log.value?.stderr ?? "");
const hasStderr = computed(() => !!stderr.value);
const shownLog = computed(() =>
  stream.value === "stderr" && hasStderr.value ? stderr.value : stdout.value,
);

const pending = computed(() =>
  searching.value ? logSearch.isPending.value : logTail.isPending.value,
);
const error = computed(() =>
  searching.value ? logSearch.error.value : logTail.error.value,
);

function refresh() {
  if (searching.value) void logSearch.refetch();
  else void logTail.refetch();
}
</script>

<template>
  <section class="deployment-log">
    <header class="deployment-log__controls">
      <div class="deployment-log__search">
        <Search :size="15" />
        <input
          v-model="terms"
          class="deployment-log__input"
          :placeholder="t('deployment.log.searchPlaceholder')"
          :disabled="disabled"
        />
      </div>
      <select v-model="combinator" class="deployment-log__select" :disabled="disabled || !searching">
        <option :value="Types.SearchCombinator.And">{{ t("deployment.log.and") }}</option>
        <option :value="Types.SearchCombinator.Or">{{ t("deployment.log.or") }}</option>
      </select>
      <label class="deployment-log__check">
        <input v-model="invert" type="checkbox" :disabled="disabled || !searching" />
        {{ t("deployment.log.invert") }}
      </label>
      <label class="deployment-log__check">
        <input v-model="timestamps" type="checkbox" :disabled="disabled" />
        {{ t("deployment.log.timestamps") }}
      </label>
      <label v-if="hasStderr" class="deployment-log__check">
        <input
          type="checkbox"
          :checked="stream === 'stderr'"
          :disabled="disabled"
          @change="stream = ($event.target as HTMLInputElement).checked ? 'stderr' : 'stdout'"
        />
        {{ t("logs.stderr") }}
      </label>
      <select v-model.number="tail" class="deployment-log__select" :disabled="disabled || searching">
        <option v-for="option in tailOptions" :key="option" :value="option">
          {{ t("deployment.log.tailLines", { count: option }) }}
        </option>
      </select>
      <Button variant="ghost" size="sm" :disabled="pending" @click="refresh">
        <RefreshCcw :size="14" />
        {{ t("common.refresh") }}
      </Button>
    </header>

    <EmptyState
      v-if="disabled"
      :title="t('deployment.log.unavailable')"
      :message="t('deployment.log.unavailableDescription')"
    />
    <EmptyState
      v-else-if="error"
      :title="t('deployment.log.failed')"
      :message="t('deployment.log.unavailableDescription')"
    />
    <p v-else-if="pending && !log" class="deployment-log__loading">{{ t("common.loading") }}</p>
    <LogViewer v-else :log="shownLog" />
  </section>
</template>

<style scoped>
.deployment-log {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.deployment-log__controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.deployment-log__search {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 9px;
  background: var(--panel);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-8, 8px);
  color: var(--muted);
}
.deployment-log__input {
  min-width: 180px;
  font: inherit;
  color: var(--text);
  background: transparent;
  border: none;
  outline: none;
}
.deployment-log__select {
  padding: 6px 9px;
  font: inherit;
  font-size: 0.86rem;
  color: var(--text);
  background: var(--panel);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-8, 8px);
}
.deployment-log__check {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 0.84rem;
  color: var(--text-2);
  cursor: pointer;
}
.deployment-log__check input {
  accent-color: var(--accent);
}
.deployment-log__loading {
  margin: 0;
  padding: 20px;
  color: var(--muted);
  font-size: 0.9rem;
}
</style>
