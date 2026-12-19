<script setup lang="ts">
/**
 * "Delete All" terminals action. Deletes every terminal on every Server
 * (Periphery's `DeleteAllTerminals` on each), whatever the page shows.
 *
 * Disabled while a search narrows the list, so "all" isn't what's shown.
 * Ported from `komodo-main/ui/src/pages/terminals/batch-delete.tsx`.
 */
import { computed, ref } from "vue";
import { Trash2 } from "lucide-vue-next";
import { useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { useI18n } from "@/i18n";
import ConfirmModal from "@/ui/ConfirmModal.vue";
import Button from "@/ui/Button.vue";

const props = defineProps<{
  noTerminals: boolean;
  /** A search narrows the list, so "all" isn't what is shown. */
  searching: boolean;
}>();

const emit = defineEmits<{
  (e: "deleted"): void;
}>();

const { t } = useI18n();
const open = ref(false);

const { mutateAsync, isPending } = useWrite("BatchDeleteAllTerminals", {
  onSuccess: () => {
    emit("deleted");
    void toast(t("terminals.deletedAll"), "success");
  },
});

const disabled = computed(() => props.noTerminals || props.searching);

async function onConfirm() {
  await mutateAsync({});
  open.value = false;
}

const hint = computed(() =>
  props.searching ? t("terminals.deleteAllSearchHint") : t("terminals.deleteAllHint"),
);
</script>

<template>
  <span class="batch-delete" :title="hint">
    <Button
      variant="danger"
      size="sm"
      :disabled="disabled"
      @click="open = true"
    >
      <Trash2 :size="14" />
      {{ t("terminals.deleteAll") }}
    </Button>

    <ConfirmModal
      :open="open"
      :title="t('terminals.deleteAllTitle')"
      :confirm-label="t('terminals.deleteAll')"
      :message="t('terminals.deleteAllHint')"
      :loading="isPending"
      @update:open="open = $event"
      @confirm="onConfirm"
    />
  </span>
</template>

<style scoped>
.batch-delete {
  display: inline-flex;
}
</style>
