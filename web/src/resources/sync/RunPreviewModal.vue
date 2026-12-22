<script setup lang="ts">
/**
 * Run preview modal: what running this sync would do, itemised.
 *
 * Ported from `resources/sync/run-preview.tsx` / `commit-preview.tsx`.
 * The previews themselves come from `@/lib/sync` (pure, shared with the
 * batch views), so the modal and the batch list never disagree.
 */
import { computed, watch } from "vue";
import { useI18n } from "@/i18n";
import { usePermissions } from "@/lib/hooks";
import { Modal, Button, StatusBadge } from "@/ui";
import { syncRunPreview } from "@/lib/sync";
import { Types } from "@/api/komodo-client";

const props = defineProps<{
  open: boolean;
  sync: Types.ResourceSync | undefined;
  syncId: string;
  /** Files hidden from this user (no Write / Inspect on the Sync). */
  filesHidden?: boolean;
}>();

const emit = defineEmits<{ "update:open": [boolean]; run: [] }>();

const { t } = useI18n();
const permissions = usePermissions({ type: "ResourceSync", id: props.syncId });
const canExecute = computed(() => permissions.value.canExecute);

const preview = computed(() =>
  props.sync ? syncRunPreview(props.sync, props.filesHidden ?? false) : undefined,
);

const hasChanges = computed(() => {
  const p = preview.value;
  return !!p && !p.refused && (p.creates + p.updates + p.deletes + p.deploys > 0);
});

const refused = computed(() => preview.value?.refused);

// A sync whose changes are refreshed while the modal is open must not
// silently lose its refusal: the button re-reads the preview each render.
watch(
  () => props.open,
  (open) => {
    if (!open) return;
  },
);
</script>

<template>
  <Modal
    :open="open"
    :title="t('Run Sync Preview')"
    @update:open="(value: boolean) => emit('update:open', value)"
  >
    <div class="sync-preview ak-stack-sm">
      <p v-if="!preview" class="ak-muted">{{ t("Loading pending changes…") }}</p>

      <p v-else-if="refused" class="sync-preview__refused ak-row">
        <StatusBadge :label="t('Refused')" tone="error" />
        {{ refused }}
      </p>

      <p v-else-if="!hasChanges" class="ak-muted">
        <StatusBadge :label="t('No pending changes')" tone="idle" />
      </p>

      <ul v-else class="sync-preview__list">
        <li v-if="preview.creates" class="ak-text-success">
          {{ t("{count} to create", { count: preview.creates }) }}
        </li>
        <li v-if="preview.updates" class="ak-text-primary">
          {{ t("{count} to update", { count: preview.updates }) }}
        </li>
        <li v-if="preview.deletes" class="ak-text-danger">
          {{ t("{count} to delete", { count: preview.deletes }) }}
        </li>
        <li v-if="preview.deploys" class="ak-text-warning">
          {{ t("{count} to deploy", { count: preview.deploys }) }}
        </li>
      </ul>
    </div>

    <template #footer>
      <Button variant="default" @click="emit('update:open', false)">{{ t("Cancel") }}</Button>
      <Button
        :disabled="!canExecute || !hasChanges || !!refused"
        @click="emit('run')"
      >
        {{ t("Execute Sync") }}
      </Button>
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

.sync-preview__list {
  display: grid;
  gap: 6px;
  margin: 0;
  padding-left: 18px;
  font-size: 13px;
}
</style>
