/**
 * Execute the sync (`RunSync`).
 *
 * Hidden outside the Execute view, when the user may not execute on
 * this Sync, or when a deleting sync's files declare nothing (Core
 * refuses the delete pass: the reason is shown in place of the button).
 * A typed-name confirm guards the destructive move, as on the resource
 * page.
 */
<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import {
  useExecute,
  useInvalidateActionStateAfter,
  usePermissions,
  useRead,
} from "@/lib/hooks";
import { Button, ConfirmModal } from "@/ui";
import { useFullResourceSync } from "./index";
import { useResourceSyncTabsView } from "./hooks";
import { syncExecuteView, syncFilesHidden } from "@/lib/sync";

const props = defineProps<{ id: string }>();
const { t } = useI18n();

const { mutateAsync: execute, isPending } = useExecute(
  "RunSync",
  useInvalidateActionStateAfter("GetResourceSyncActionState") as any,
);
const actionState = useRead(
  "GetResourceSyncActionState",
  { sync: props.id },
  { refetchInterval: 5_000 },
);
const syncing = computed(() => actionState.data.value?.syncing);
const sync = useFullResourceSync(props.id);
const perms = usePermissions({ type: "ResourceSync", id: props.id });
const level = computed(() => perms.value.level);
const specific = computed(() => perms.value.specific);
const filesHidden = computed(() => syncFilesHidden(level.value, specific.value));
const { view } = useResourceSyncTabsView(() => sync.value, () => filesHidden.value);

const confirmOpen = ref(false);
const pending = computed(() => isPending.value || !!syncing.value);

const executeView = computed(() =>
  sync.value ? syncExecuteView(sync.value, filesHidden.value) : "none",
);

const refusedMessage = computed(
  () =>
    sync.value?.info?.pending_error ||
    t(
      "The sync files declare nothing, so Core refuses to delete. Set 'Allow Deleting Everything' to delete everything this sync includes.",
    ),
);

async function confirmExecute() {
  await execute({ sync: props.id } as never);
}
</script>

<template>
  <template v-if="view === 'Execute' && sync">
    <!-- Delete pass refused by Core: show why instead of the button -->
    <div v-if="executeView === 'refused'" class="exec-refused ak-stack-sm">
      <Button variant="default" disabled>{{ t("Execute Sync") }}</Button>
      <p class="exec-refused__reason ak-text-danger ak-small">{{ refusedMessage }}</p>
    </div>

    <template v-else-if="executeView === 'execute'">
      <Button :disabled="pending" :loading="pending" @click="confirmOpen = true">
        {{ t("Execute Sync") }}
      </Button>
      <ConfirmModal
        v-model:open="confirmOpen"
        :title="t('Confirm Execute Sync')"
        :confirm-label="t('Execute Sync')"
        :confirm-name="sync.name"
        :loading="pending"
        danger
        @confirm="confirmExecute"
      >
        {{ t("Executing this sync applies its pending changes to the UI.") }}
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
