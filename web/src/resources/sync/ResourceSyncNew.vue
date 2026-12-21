/**
 * `New Resource Sync` dialog (`CreateResourceSync`), pre-filling
 * `linked_repo` when opened from a Repo page.
 */
<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "@/i18n";
import { useInvalidate, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button, FormField, Modal } from "@/ui";

const props = withDefaults(defineProps<{ repoId?: string; serverId?: string }>(), {});

const { t } = useI18n();
const open = ref(false);
const name = ref("");
const copied = ref(false);
const invalidate = useInvalidate();
const { mutateAsync, isPending } = useWrite("CreateResourceSync", {
  onSuccess: () => {
    invalidate(["ListResourceSyncs"], ["GetResourceSyncsSummary"]);
    toast(t("Resource sync created."), "success");
    open.value = false;
    name.value = "";
    copied.value = false;
  },
});

async function create() {
  if (!name.value.trim()) return;
  if (copied.value) {
    await mutateAsync({ name: name.value.trim(), config: {}, copy: true } as any);
  } else {
    await mutateAsync({
      name: name.value.trim(),
      config: props.repoId ? { linked_repo: props.repoId } : {},
    } as any);
  }
}
</script>

<template>
  <Button @click="open = true">{{ t("New Sync") }}</Button>
  <Modal v-model:open="open" :title="t('New Sync')" size="sm">
    <FormField :label="t('Name')" html-for="sync-new-name">
      <input
        id="sync-new-name"
        v-model="name"
        class="ak-input"
        type="text"
        autocomplete="off"
        :placeholder="t('Input name')"
        @keydown.enter="create"
      />
    </FormField>
    <FormField :label="t('Copy From Existing')">
      <input v-model="copied" type="checkbox" />
      <span class="ak-muted">{{ t("Copy config from an existing sync") }}</span>
    </FormField>
    <template #footer>
      <Button variant="default" @click="open = false">{{ t("Cancel") }}</Button>
      <Button :loading="isPending" :disabled="!name.trim()" @click="create">
        {{ t("Create") }}
      </Button>
    </template>
  </Modal>
</template>

