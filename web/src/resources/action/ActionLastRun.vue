<template>
  <section class="action-last-run">
    <header class="action-last-run-head">
      <h3>{{ t("resources.action.lastRun") }}</h3>
      <span v-if="fullUpdate" class="ak-muted">
        {{ fmtTimestamp(finishedTs, t("resources.common.never")) }}
      </span>
      <span v-if="exitStatus !== undefined" class="ak-muted">
        {{ t("resources.common.status") }}: {{ exitStatus }}
      </span>
    </header>

    <p v-if="running" class="ak-muted">
      {{ t("resources.action.lastRunInProgress") }}
    </p>

    <template v-if="log">
      <div v-if="log.stdout" class="action-last-run-block">
        <header class="action-last-run-block-head">
          <span>{{ t("resources.common.stdout") }}</span>
        </header>
        <LogViewer :log="log.stdout" :auto-scroll="false" height="260px" />
      </div>
      <div v-if="log.stderr" class="action-last-run-block">
        <header class="action-last-run-block-head ak-text-danger">
          <span>{{ t("resources.common.stderr") }}</span>
        </header>
        <LogViewer :log="log.stderr" :auto-scroll="false" height="200px" />
      </div>
      <p v-if="!log.stdout && !log.stderr" class="ak-muted">
        {{ t("resources.action.lastRunNone") }}
      </p>
    </template>

    <template v-else-if="errors.length">
      <p class="ak-muted">{{ t("resources.action.lastRunFailedEarly") }}</p>
      <div
        v-for="(entry, i) in errors"
        :key="i"
        class="action-last-run-block"
      >
        <header class="action-last-run-block-head ak-text-danger">
          <span>{{ entry.stage }}</span>
        </header>
        <LogViewer :log="entry.stderr" :auto-scroll="false" height="140px" />
      </div>
    </template>

    <p v-else-if="!running" class="ak-muted">
      {{ t("resources.action.neverRun") }}
    </p>
  </section>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { Types } from "@/api/komodo-client";
import { useRead } from "@/lib/hooks";
import LogViewer from "@/components/common/LogViewer.vue";
import {
  actionRunEarlyErrors,
  actionRunLog,
} from "@/resources/procedure/procedure-lib";
import { fmtTimestamp, getRunUpdateQuery, useResourceT } from "./resource-kit";

/**
 * The Action's Last Run block, shown under the script editor.
 *
 * Core writes a run's output when it ends, so a run in progress has none
 * yet and the last finished one is shown. A run which failed before its
 * script ran (scheduling, setup) has no `Execute Action` log: its errors
 * say why, and they are shown instead of an empty "no output".
 */
const props = defineProps<{ id: string }>();
const t = useResourceT();

const updatesQuery = useRead("ListUpdates", {
  query: getRunUpdateQuery(
    { type: "Action", id: props.id },
    Types.Operation.RunAction,
  ),
});
const updates = computed(
  () => updatesQuery.data.value?.updates ?? [],
);

/** A run whose Update is not yet Complete has no output written yet. */
const running = computed(
  () =>
    updates.value.length > 0 &&
    updates.value[0].status !== Types.UpdateStatus.Complete,
);

const finished = computed(() =>
  updates.value.find(
    (update) => update.status === Types.UpdateStatus.Complete,
  ),
);

const fullUpdateQuery = useRead(
  "GetUpdate",
  () => ({ id: finished.value?.id ?? "" }),
  {
    enabled: () => !!finished.value?.id,
  },
);
const fullUpdate = computed(
  () => fullUpdateQuery.data.value ?? undefined,
);

const log = computed(() => actionRunLog(fullUpdate.value));
const errors = computed(() => actionRunEarlyErrors(fullUpdate.value, log.value));
/**
 * The script log carries no exit code (`Log` has no `exit_status`); the
 * exit status is shown as the run's success flag.
 */
const exitStatus = computed(() =>
  log.value === undefined ? undefined : log.value.success ? 0 : 1,
);
const finishedTs = computed(() => finished.value?.start_ts);
</script>

<style scoped>
.action-last-run {
  display: grid;
  gap: 12px;
  min-width: 0;
  margin-top: 6px;
  padding-top: 12px;
  border-top: 1px solid var(--ak-border);
}

.action-last-run-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 10px;
  min-width: 0;
}

.action-last-run-head h3 {
  color: var(--ak-ink);
  font-size: 13px;
  font-weight: 650;
}

.action-last-run-block {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.action-last-run-block-head {
  color: var(--ak-muted);
  font-size: var(--ak-fs-xs);
  font-weight: 600;
}
</style>
