/**
 * Commit the sync (`CommitSync`).
 *
 * Hidden outside the Commit view (managed mode only) and from a user
 * without Write. A commit Core would refuse (a first resource path which
 * isn't a `.toml` file, or pending changes which couldn't be read) shows
 * the reason in place of the button, from `syncCommitPreview`.
 */
<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { useInvalidate, usePermissions, useWrite } from "@/lib/hooks";
import { Button, ConfirmModal } from "@/ui";
import { useFullResourceSync } from "./index";
import { useResourceSyncTabsView } from "./hooks";
import { syncCommitPreview, syncCommitView } from "@/lib/sync";

const props = defineProps<{ id: string }>();
const { t } = useI18n();

const invalidate = useInvalidate();
const { mutateAsync: commit, isPending } = useWrite("CommitSync", {
  onSuccess: () => invalidate(["GetResourceSync"], ["ListResourceSyncs"]),
});
const sync = useFullResourceSync(props.id);
const perms = usePermissions({ type: "ResourceSync", id: props.id });
const canWrite = computed(() => perms.value.canWrite);
const { view } = useResourceSyncTabsView(() => sync.value);

const confirmOpen = ref(false);

const preview = computed(() => (sync.value ? syncCommitPreview(sync.value) : undefined));
const commitView = computed(() => (preview.value ? syncCommitView(preview.value) : "none"));

async function confirmCommit() {
  await commit({ sync: props.id } as never);
}
</script>

<template>
  <template v-if="view === 'Commit' && canWrite && sync">
    <!-- Core would refuse the commit: show why -->
    <div v-if="commitView === 'refused'" class="exec-refused ak-stack-sm">
      <Button variant="default" disabled>{{ t("Commit Changes") }}</Button>
      <p class="exec-refused__reason ak-text-danger ak-small">{{ preview?.refused }}</p>
    </div>

    <!-- A fresh sync's first commit writes everything it includes -->
    <Button
      v-else-if="commitView === 'first'"
      :disabled="isPending"
      :loading="isPending"
      @click="confirmCommit"
    >
      {{ t("Commit Changes") }}
    </Button>

    <template v-else-if="commitView === 'commit'">
      <Button :disabled="isPending" :loading="isPending" @click="confirmOpen = true">
        {{ t("Commit Changes") }}
      </Button>
      <ConfirmModal
        v-model:open="confirmOpen"
        :title="t('Confirm Commit Changes')"
        :confirm-label="t('Commit Changes')"
        :confirm-name="sync.name"
        :loading="isPending"
        @confirm="confirmCommit"
      >
        {{ t("Committing rewrites the sync file with the resources it includes.") }}
      </ConfirmModal>
    </template>
  </template>
</template>


<style scoped>
.exec-refused {
  align-items: flex-start;
  min-width: 0;
}

.exec-refused__reason {
  margin: 0;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
</style>
