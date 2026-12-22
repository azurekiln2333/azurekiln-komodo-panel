<script setup lang="ts">
/**
 * Commit preview modal: what committing this sync would write into its
 * file, and why Core would refuse it (ported from
 * `resources/sync/commit-preview.tsx`).
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { usePermissions } from "@/lib/hooks";
import { Modal, Button, StatusBadge } from "@/ui";
import { syncCommitPreview, syncCommitView } from "@/lib/sync";
import { Types } from "@/api/komodo-client";

const props = defineProps<{
  open: boolean;
  sync: Types.ResourceSync | undefined;
  syncId: string;
}>();

const emit = defineEmits<{ "update:open": [boolean]; commit: [] }>();

const { t } = useI18n();
const permissions = usePermissions({ type: "ResourceSync", id: props.syncId });
const canWrite = computed(() => permissions.value.canWrite);

const preview = computed(() => (props.sync ? syncCommitPreview(props.sync) : undefined));
const commitView = computed(() => (preview.value ? syncCommitView(preview.value) : "none"));
const canCommit = computed(
  () =>
    canWrite.value && (commitView.value === "first" || commitView.value === "commit"),
);
</script>

<template>
  <Modal
    :open="open"
    :title="t('Commit Preview')"
    @update:open="(value: boolean) => emit('update:open', value)"
  >
    <div class="sync-preview ak-stack-sm">
      <p v-if="!preview" class="ak-muted">{{ t("Loading pending changes…") }}</p>

      <p v-else-if="commitView === 'refused'" class="sync-preview__refused ak-row">
        <StatusBadge :label="t('Refused')" tone="error" />
        {{ preview.refused }}
      </p>

      <p v-else-if="commitView === 'first'" class="ak-text-primary">
        {{ t("First commit: writes the resources it includes") }}
      </p>

      <p v-else-if="commitView === 'none'" class="ak-muted">
        <StatusBadge :label="t('No pending changes')" tone="idle" />
      </p>

      <p v-else>
        {{
          t("{count} to commit", {
            count: preview.changes,
          })
        }}
      </p>
    </div>

    <template #footer>
      <Button variant="default" @click="emit('update:open', false)">{{ t("Cancel") }}</Button>
      <Button :disabled="!canCommit" @click="emit('commit')">{{ t("Commit Changes") }}</Button>
    </template>
  </Modal>
</template>


<style scoped>
.sync-preview {
  min-width: 0;
}

.sync-preview__refused {
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--ak-danger-line);
  border-radius: var(--ak-radius-sm);
  background: var(--ak-danger-soft);
  color: var(--ak-danger);
  font-size: 13px;
  line-height: 1.55;
}
</style>
