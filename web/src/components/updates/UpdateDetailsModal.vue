<script setup lang="ts">
/**
 * Update details inside a modal dialog.
 *
 * Used where a full page is too heavy: the updates table on a resource page
 * and the topbar dropdown open the details in place instead of navigating.
 * The modal is deliberately wide because update logs are wide.
 */
import { useI18n } from "@/i18n";
import Modal from "@/ui/Modal.vue";
import UpdateDetails from "./UpdateDetails.vue";

const props = withDefaults(
  defineProps<{
    open: boolean;
    updateId?: string;
    title?: string;
  }>(),
  { title: undefined },
);

const emit = defineEmits<{
  (e: "update:open", open: boolean): void;
  (e: "close"): void;
}>();

const { t } = useI18n();

function onOpen(open: boolean) {
  emit("update:open", open);
  if (!open) emit("close");
}
</script>

<template>
  <Modal
    :open="props.open"
    :title="props.title ?? t('updates.detail')"
    xwide
    @update:open="onOpen"
  >
    <UpdateDetails v-if="props.open && props.updateId" :update-id="props.updateId" />
    <div v-else-if="props.open" class="ak-muted ak-small">{{ t("common.loading") }}</div>
  </Modal>
</template>
