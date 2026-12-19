<script setup lang="ts">
/**
 * Delete a single terminal (confirm step), used on `/terminals` and the
 * dedicated terminal page. Ported from `komodo-main/ui/src/pages/terminals/delete.tsx`.
 */
import { computed, ref } from "vue";
import { Trash2 } from "lucide-vue-next";
import type { Types } from "@/api/komodo-client";
import { useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { useI18n } from "@/i18n";
import ConfirmModal from "@/ui/ConfirmModal.vue";
import Button from "@/ui/Button.vue";

const props = withDefaults(
  defineProps<{
    target: Types.TerminalTarget;
    terminal: string;
    disabled?: boolean;
    size?: "sm" | "md";
  }>(),
  { disabled: false, size: "sm" },
);

const emit = defineEmits<{
  (e: "deleted"): void;
}>();

const { t } = useI18n();
const open = ref(false);

const { mutateAsync, isPending } = useWrite("DeleteTerminal", {
  onSuccess: () => {
    emit("deleted");
    void toast(t("terminals.deleted"), "success");
  },
});

async function onConfirm() {
  await mutateAsync({ target: props.target, terminal: props.terminal });
  open.value = false;
}

const title = computed(() => t("terminals.deleteConfirm", { name: props.terminal }));
</script>

<template>
  <span>
    <Button
      variant="danger"
      :size="size"
      :disabled="disabled"
      :title="t('terminals.delete')"
      @click="open = true"
    >
      <Trash2 :size="14" />
      {{ t("common.delete") }}
    </Button>

    <ConfirmModal
      :open="open"
      :title="title"
      :confirm-label="t('common.delete')"
      :loading="isPending"
      @update:open="open = $event"
      @confirm="onConfirm"
    />
  </span>
</template>
