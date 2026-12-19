<template>
  <ConfirmByName
    :title="t('resources.repo.delete.title')"
    :confirm-text="repo?.name ?? id"
    :loading="deleting"
    :disabled="!canWrite"
    :skip-confirm="skipConfirm"
    @confirm="remove"
  >
    {{ t("resources.repo.delete.button") }}
  </ConfirmByName>
</template>

<script setup lang="ts">
/**
 * Delete a Repo (`DeleteRepo`), guarded by typing its name.
 *
 * Ported from `komodo-main/ui/src/components/confirm/top-right.tsx` as wired
 * by the generic `ResourcePage` header actions. Core's
 * `GetCoreInfo.disable_confirm_dialog` is honoured (`skipConfirm`), and Write
 * on the Repo is required.
 */
import { computed } from "vue";
import type { Types } from "@/api/komodo-client";
import { useListItem, usePermissions, useRead, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import ConfirmByName from "../build/ConfirmByName.vue";
import { useRepoText } from "./repo-text";

const props = defineProps<{ id: string }>();
const t = useRepoText();

const repo = computed(
  () => useListItem("Repo", props.id) as Types.RepoListItem | undefined,
);
const perms = usePermissions({ type: "Repo", id: props.id });
const canWrite = computed(() => perms.value.canWrite);

const coreInfo = useRead("GetCoreInfo", {}, { retry: () => false }).data;
const skipConfirm = computed(
  () =>
    (coreInfo.value as { disable_confirm_dialog?: boolean } | undefined)
      ?.disable_confirm_dialog === true,
);

const { mutate, isPending: deleting } = useWrite("DeleteRepo", {
  onSuccess: () => {
    toast(t("resources.repo.delete.deleted"), "success");
  },
});

function remove() {
  if (canWrite.value) mutate({ id: props.id });
}
</script>
