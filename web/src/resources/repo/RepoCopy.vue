<template>
  <button
    type="button"
    class="ak-btn is-ghost"
    :disabled="!canWrite"
    @click="open = true"
  >
    {{ t("resources.repo.copy.button") }}
  </button>

  <Modal
    :open="open"
    :title="t('resources.repo.copy.title')"
    :subtitle="t('resources.repo.copy.subtitle')"
    @update:open="(v: boolean) => (open = v)"
  >
    <FormField :label="t('resources.common.name')" :id="`repo-copy-name-${id}`">
      <input
        :id="`repo-copy-name-${id}`"
        v-model="name"
        class="ak-input"
        type="text"
        autocomplete="off"
        spellcheck="false"
        :placeholder="t('resources.repo.copy.namePlaceholder', { name: repo?.name ?? id })"
        @keydown.enter.prevent="copy"
      />
    </FormField>

    <template #footer>
      <button type="button" class="ak-btn" :disabled="copying" @click="open = false">
        {{ t("resources.common.cancel") }}
      </button>
      <button
        type="button"
        class="ak-btn is-primary"
        :disabled="copying || !name.trim()"
        @click="copy"
      >
        {{ t("resources.common.create") }}
      </button>
    </template>
  </Modal>
</template>

<script setup lang="ts">
/**
 * Copy a Repo (`CopyRepo`): creates a new Repo with the same config under a
 * new name.
 *
 * Ported from the `Copy` action of `komodo-main/ui/src/components/confirm` as
 * wired by the generic resource page. Core refuses a name already in use, so
 * the dialog only validates that the name is non-empty and different from the
 * source.
 */
import { computed, ref } from "vue";
import type { Types } from "@/api/komodo-client";
import { useInvalidate, useListItem, usePermissions, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { FormField, Modal } from "@/ui";
import { useRepoText } from "./repo-text";

const props = defineProps<{ id: string }>();
const t = useRepoText();

const repo = computed(
  () => useListItem("Repo", props.id) as Types.RepoListItem | undefined,
);
const perms = usePermissions({ type: "Repo", id: props.id });
const canWrite = computed(() => perms.value.canWrite);

const invalidate = useInvalidate();
const open = ref(false);
const name = ref("");

const { mutateAsync, isPending: copying } = useWrite("CopyRepo", {
  onSuccess: (created: Types.Repo) => {
    toast(t("resources.repo.copy.created", { name: created.name }), "success");
    open.value = false;
    name.value = "";
  },
});

async function copy() {
  const next = name.value.trim();
  if (!next || next === repo.value?.name) return;
  await mutateAsync({ id: props.id, name: next } as never);
  invalidate(["ListRepos"], ["GetReposSummary"]);
}

defineExpose({ open });
</script>
