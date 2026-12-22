/**
 * Resource Sync batch executions for selected rows.
 *
 * Core exposes no `BatchRunSync` / `BatchCommitSync`, so the batch bar
 * fans `RunSync` / `CommitSync` out over the selected syncs itself, one
 * call per sync (the previews come from `@/lib/sync`, so the batch shows
 * exactly what the sync's own page shows). A sync whose changes are not
 * known yet, or which Core would refuse, blocks the run.
 */
<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { useExecute, useInvalidate, useRead, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button, Modal } from "@/ui";
import { syncCommitPreview, syncRunPreview, syncCommitView, type SyncRunPreview } from "@/lib/sync";

const props = withDefaults(defineProps<{ names?: string[] }>(), { names: () => [] });
const emit = defineEmits<{ done: [] }>();

const { t } = useI18n();
const selected = computed(() => props.names);
const disabled = computed(() => selected.value.length === 0);

const invalidate = useInvalidate();
const { mutateAsync: runSync, isPending: running } = useExecute("RunSync");
const { mutateAsync: commitSync, isPending: committing } = useWrite("CommitSync");

const runOpen = ref(false);
const commitOpen = ref(false);

/** One `ListFullResourceSyncs` read for every selected sync. */
const syncs = useRead(
  "ListFullResourceSyncs",
  { query: { names: selected.value }, limit: selected.value.length },
  { enabled: computed(() => selected.value.length > 0) },
);

const previews = computed(() => {
  const result: Record<string, SyncRunPreview | undefined> = {};
  for (const sync of syncs.data.value ?? []) {
    result[sync.name] = syncRunPreview(sync);
  }
  return result;
});

/** The commit preview of each selected sync (managed mode, `.toml` path). */
const commitViews = computed(() => {
  const result: Record<string, string> = {};
  for (const sync of syncs.data.value ?? []) {
    result[sync.name] = syncCommitView(syncCommitPreview(sync));
  }
  return result;
});

const blocked = computed(
  () => selected.value.some((name) => !previews.value[name] || previews.value[name]?.refused),
);

const refused = computed(() =>
  selected.value.filter((name) => previews.value[name]?.refused),
);

const commitBlocked = computed(() =>
  selected.value.some((name) => {
    const view = commitViews.value[name];
    return view === undefined || view === "refused" || view === "none";
  }),
);

async function invalidateSyncs() {
  invalidate(["ListResourceSyncs"], ["ListFullResourceSyncs"], ["GetResourceSync"]);
}

async function runBatch() {
  await Promise.all(selected.value.map((name) => runSync({ sync: name } as never)));
  await invalidateSyncs();
  runOpen.value = false;
  emit("done");
  toast(t("Batch run sync sent."), "info");
}

async function commitBatch() {
  await Promise.all(selected.value.map((name) => commitSync({ sync: name } as never)));
  await invalidateSyncs();
  commitOpen.value = false;
  emit("done");
  toast(t("Batch commit sync sent."), "info");
}
</script>

<template>
  <Button variant="default" :disabled="disabled" @click="runOpen = true">
    {{ t("Run Sync") }}
  </Button>
  <Button variant="default" :disabled="disabled" @click="commitOpen = true">
    {{ t("Commit Sync") }}
  </Button>

  <Modal v-model:open="runOpen" :title="t('Run Sync Preview')">
    <ul class="batch-preview">
      <li v-for="name in selected" :key="name">
        <b>{{ name }}</b>:
        <template v-if="!previews[name]">{{ t("Loading pending changes…") }}</template>
        <template v-else-if="previews[name]?.refused">
          <span class="ak-text-danger">{{ previews[name]?.refused }}</span>
        </template>
        <template v-else>
          {{ t("{creates} to create", { creates: previews[name]?.creates ?? 0 }) }},
          {{ t("{updates} to update", { updates: previews[name]?.updates ?? 0 }) }},
          {{ t("{deletes} to delete", { deletes: previews[name]?.deletes ?? 0 }) }},
          {{ t("{deploys} to deploy", { deploys: previews[name]?.deploys ?? 0 }) }}
        </template>
      </li>
    </ul>
    <p v-if="refused.length" class="ak-text-danger">
      {{ t("{count} sync(s) cannot be run from the UI", { count: refused.length }) }}
    </p>
    <template #footer>
      <Button variant="default" @click="runOpen = false">{{ t("Cancel") }}</Button>
      <Button :loading="running" :disabled="blocked" @click="runBatch">
        {{ t("Execute Sync") }}
      </Button>
    </template>
  </Modal>

  <Modal v-model:open="commitOpen" :title="t('Commit Sync Preview')">
    <ul class="batch-preview">
      <li v-for="name in selected" :key="name">
        <b>{{ name }}</b>:
        <span v-if="commitViews[name] === 'refused'" class="ak-text-danger">
          {{ t("Core would refuse the commit (not managed, or no '.toml' resource path).") }}
        </span>
        <span v-else-if="commitViews[name] === 'none'" class="ak-muted">
          {{ t("No pending changes") }}
        </span>
        <span v-else-if="commitViews[name] === 'first'" class="ak-text-primary">
          {{ t("First commit: writes the resources it includes") }}
        </span>
        <span v-else-if="commitViews[name]" class="ak-text-primary">{{ t("Ready to commit") }}</span>
        <span v-else class="ak-muted">{{ t("Loading pending changes…") }}</span>
      </li>
    </ul>
    <template #footer>
      <Button variant="default" @click="commitOpen = false">{{ t("Cancel") }}</Button>
      <Button :loading="committing" :disabled="commitBlocked" @click="commitBatch">
        {{ t("Commit Changes") }}
      </Button>
    </template>
  </Modal>
</template>


<style scoped>
.batch-preview {
  display: grid;
  gap: 6px;
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
  overflow-wrap: anywhere;
}
</style>
