<script setup lang="ts">
import { computed, ref } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { useRead, useWrite, useInvalidate, useUser, useSetTitle, useDebouncedTermSearch } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button, ConfirmModal, DataTable, FormField, Modal, SearchInput, type DataTableColumn } from "@/ui";
import { filterBySplit, fmtUpperCamelcase, oidOf } from "@/components/permissions/utils";
import { useConfirmDialog } from "@/components/permissions/confirm-dialog";
import TagChip from "@/components/user/TagChip.vue";

const { t } = useI18n();
const { search } = useDebouncedTermSearch();
useSetTitle("settings.tabs.tags");

const me = useUser().data;
const tags = useRead("ListTags", {}).data;
const invalidate = useInvalidate();

const filtered = computed(() =>
  filterBySplit(tags.value ?? [], search.value, (tag) => tag.name),
);

const createOpen = ref(false);
const newName = ref("");
const createTag = useWrite("CreateTag", {
  onSuccess: () => {
    invalidate(["ListTags"]);
    toast(t("settings.tags.created"), "success");
    createOpen.value = false;
    newName.value = "";
  },
});

const renameTag = useWrite("RenameTag", {
  onSuccess: () => { invalidate(["ListTags"]); toast(t("settings.tags.renamed"), "success"); },
});
const updateColor = useWrite("UpdateTagColor", {
  onSuccess: () => { invalidate(["ListTags"]); toast(t("settings.tags.colorUpdated"), "success"); },
});
const deleteTag = useWrite("DeleteTag", {
  onSuccess: () => { invalidate(["ListTags"]); toast(t("settings.tags.deleted"), "success"); },
});

const allColors = Object.values(Types.TagColor) as Types.TagColor[];

function canEdit(tag: Types.Tag) {
  const uid = oidOf(me.value);
  if (me.value?.admin) return true;
  return tag.owner === uid;
}

/** `DataTable` hands rows back as plain records. */
function tagRow(row: Record<string, unknown>): Types.Tag {
  return row as unknown as Types.Tag;
}

// Rename
const renameOpen = ref(false);
const renameId = ref("");
const renameValue = ref("");

/**
 * The tag being renamed / inspected, freshly read from Core with `GetTag`.
 * The list may be a poll behind (another admin renamed or recoloured it), so
 * the editor opens on the authoritative record.
 */
const detailTag = useRead(
  "GetTag",
  () => ({ tag: renameId.value }),
  { enabled: computed(() => renameOpen.value && !!renameId.value) },
);

const detail = computed<Types.Tag | undefined>(() => detailTag.data.value);

function openRename(tag: Types.Tag) {
  const id = oidOf(tag);
  if (!id) return;
  renameId.value = id;
  renameValue.value = tag.name;
  renameOpen.value = true;
}

function saveRename() {
  renameTag.mutate({ id: renameId.value, name: renameValue.value });
  renameOpen.value = false;
}

const columns = computed<DataTableColumn[]>(() => [
  { key: "name", label: t("settings.tags.name") },
  { key: "color", label: t("settings.tags.color") },
  { key: "delete", label: t("common.delete") },
]);

const rows = computed(
  () => filtered.value as unknown as Record<string, unknown>[],
);

const confirmDialog = useConfirmDialog();

function askDelete(tag: Types.Tag) {
  confirmDialog.ask(
    {
      title: t("settings.tags.delete"),
      message: tag.name,
      confirmLabel: t("common.delete"),
    },
    () => deleteTag.mutate({ id: oidOf(tag) ?? "" }),
  );
}
</script>

<template>
  <div class="settings-tab">
    <div class="settings-toolbar">
      <Button primary @click="createOpen = true">{{ t("settings.tags.newTag") }}</Button>
      <SearchInput v-model="search" :placeholder="t('common.search')" />
    </div>

    <DataTable :rows="rows" :columns="columns" :empty-text="t('common.empty')">
      <template #cell-name="{ row }">
        <div class="tag-name-cell">
          <TagChip :tag="tagRow(row)" />
          <Button size="sm" variant="ghost" :disabled="!canEdit(tagRow(row))" @click="openRename(tagRow(row))">
            {{ t("common.rename") }}
          </Button>
        </div>
      </template>
      <template #cell-color="{ row }">
        <select
          class="ak-select tag-color-select"
          :value="tagRow(row).color ?? 'Slate'"
          :disabled="!canEdit(tagRow(row))"
          @change="(e: Event) => updateColor.mutate({ tag: oidOf(tagRow(row)) ?? tagRow(row).name, color: (e.target as HTMLSelectElement).value as Types.TagColor })"
        >
          <option v-for="c in allColors" :key="c" :value="c">{{ fmtUpperCamelcase(c) }}</option>
        </select>
      </template>
      <template #cell-delete="{ row }">
        <Button
          variant="danger"
          size="sm"
          :disabled="!canEdit(tagRow(row))"
          :loading="deleteTag.isPending.value"
          @click="askDelete(tagRow(row))"
        >
          {{ t("common.delete") }}
        </Button>
      </template>
    </DataTable>

    <ConfirmModal
      :open="confirmDialog.open.value"
      :title="confirmDialog.state.value.title"
      :message="confirmDialog.state.value.message"
      :confirm-label="confirmDialog.state.value.confirmLabel"
      :danger="confirmDialog.state.value.danger ?? true"
      @update:open="(open: boolean) => { if (!open) confirmDialog.close(); }"
      @confirm="confirmDialog.confirm"
    />

    <Modal :open="createOpen" :title="t('settings.tags.newTag')" @update:open="(v: boolean) => (createOpen = v)">
      <FormField :label="t('settings.tags.name')">
        <input v-model="newName" class="ak-input" :placeholder="t('settings.tags.namePlaceholder')" />
      </FormField>
      <template #footer>
        <Button variant="secondary" @click="createOpen = false">{{ t("common.cancel") }}</Button>
        <Button primary :loading="createTag.isPending.value" :disabled="!newName.trim()" @click="createTag.mutate({ name: newName })">
          {{ t("common.create") }}
        </Button>
      </template>
    </Modal>

    <Modal :open="renameOpen" :title="t('settings.tags.rename')" @update:open="(v: boolean) => (renameOpen = v)">
      <FormField :label="t('settings.tags.name')">
        <input v-model="renameValue" class="ak-input" />
      </FormField>
      <p class="ak-muted ak-small tag-detail-hint">
        {{ t("settings.tags.detailTitle") }}:
        <TagChip v-if="detail" :tag="detail" />
        <span class="ak-mono">{{ detail?.name ?? renameValue }}</span>
        <span v-if="detail?.color" class="ak-mono">· {{ detail.color }}</span>
      </p>
      <template #footer>
        <Button variant="secondary" @click="renameOpen = false">{{ t("common.cancel") }}</Button>
        <Button primary :loading="renameTag.isPending.value" @click="saveRename">{{ t("common.save") }}</Button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
.settings-tab { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; min-width: 0; }
.settings-toolbar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; min-width: 0; }
.tag-name-cell { display: flex; align-items: center; gap: 8px; min-width: 0; flex-wrap: wrap; }
.tag-color-select { max-width: 220px; }
.tag-detail-hint { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin: 8px 0 0; min-width: 0; }
</style>
