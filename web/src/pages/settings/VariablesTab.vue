<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { useRead, useWrite, useInvalidate, useUser, useSetTitle, useDebouncedTermSearch } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button, ConfirmModal, CopyText, DataTable, FormField, Modal, SearchInput, Switch, type DataTableColumn } from "@/ui";
import { filterBySplit } from "@/components/permissions/utils";
import { useConfirmDialog } from "@/components/permissions/confirm-dialog";

const { t } = useI18n();
const { search } = useDebouncedTermSearch();
useSetTitle("settings.tabs.variables");

const user = useUser().data;
const disabled = computed(() => !user.value?.admin);

const variables = useRead("ListVariables", {}).data;
const secrets = useRead("ListSecrets", {}).data;
const invalidate = useInvalidate();

const filtered = computed(() =>
  filterBySplit(variables.value ?? [], search.value, (v) => v.name),
);

const SECRET_LOOKING_NAME = /PASS|SECRET|TOKEN|KEY|CREDENTIAL/i;
function looksSecret(name: string) {
  return SECRET_LOOKING_NAME.test(name);
}

const updateValue = useWrite("UpdateVariableValue", {
  onSuccess: () => { invalidate(["ListVariables"]); toast(t("settings.variables.valueUpdated"), "success"); },
});
const updateDesc = useWrite("UpdateVariableDescription", {
  onSuccess: () => { invalidate(["ListVariables"]); toast(t("settings.variables.descUpdated"), "success"); },
});
const updateIsSecret = useWrite("UpdateVariableIsSecret", {
  onSuccess: () => { invalidate(["ListVariables"]); toast(t("settings.variables.secretUpdated"), "success"); },
});
const deleteVar = useWrite("DeleteVariable", {
  onSuccess: () => { invalidate(["ListVariables"]); toast(t("settings.variables.deleted"), "success"); },
});

const createOpen = ref(false);
const newName = ref("");
const newValue = ref("");
const newSecret = ref(true);
const create = useWrite("CreateVariable", {
  onSuccess: () => {
    invalidate(["ListVariables"]);
    toast(t("settings.variables.created"), "success");
    createOpen.value = false;
    newName.value = "";
    newValue.value = "";
    newSecret.value = true;
  },
});

function submitCreate() {
  create.mutate({ name: newName.value, value: newValue.value, is_secret: newSecret.value });
}

// Inline edit modal for value / description
const editOpen = ref(false);
const editField = ref<"value" | "description">("value");
const editName = ref("");
const editValue = ref("");
const editLooksSecret = ref(false);

function openEdit(name: string, field: "value" | "description", value: string, secret: boolean) {
  editName.value = name;
  editField.value = field;
  editValue.value = value;
  editLooksSecret.value = secret;
  editOpen.value = true;
}
function saveEdit() {
  if (editField.value === "value") {
    updateValue.mutate({ name: editName.value, value: editValue.value });
  } else {
    updateDesc.mutate({ name: editName.value, description: editValue.value });
  }
  editOpen.value = false;
}

const columns: DataTableColumn[] = [
  { key: "name", label: t("settings.variables.name"), sortable: false },
  { key: "secret", label: t("settings.variables.secret"), sortable: false },
  { key: "value", label: t("settings.variables.value"), sortable: false },
  { key: "description", label: t("settings.variables.description"), sortable: false },
  { key: "delete", label: t("settings.variables.delete"), sortable: false },
];

const rows = computed(
  () => filtered.value as unknown as Record<string, unknown>[],
);

const confirmDialog = useConfirmDialog();

function askDelete(name: string) {
  confirmDialog.ask(
    {
      title: t("settings.variables.delete"),
      message: name,
      confirmLabel: t("common.delete"),
    },
    () => deleteVar.mutate({ name }),
  );
}


</script>

<template>
  <div class="settings-tab">
    <div class="settings-toolbar">
      <Button primary @click="createOpen = true">{{ t("settings.variables.newVariable") }}</Button>
      <SearchInput v-model="search" :placeholder="t('common.search')" />
    </div>

    <DataTable :rows="rows" :columns="columns" :empty-text="t('common.empty')">
      <template #cell-name="{ row }">
        <CopyText :value="String(row.name ?? '')" :label="t('settings.variables.name')" />
      </template>
      <template #cell-secret="{ row }">
        <Switch
          :model-value="!!row.is_secret"
          :disabled="disabled"
          @update:model-value="(v: boolean) => updateIsSecret.mutate({ name: String(row.name ?? ''), is_secret: v })"
        />
      </template>
      <template #cell-value="{ row }">
        <div class="settings-cell-row">
          <Button size="sm" class="settings-value-btn" @click="openEdit(String(row.name ?? ''), 'value', String(row.value ?? ''), !!row.is_secret)">
            <span v-if="row.is_secret">{{ "*".repeat(String(row.value ?? "").length) }}</span>
            <span v-else>{{ row.value || "—" }}</span>
          </Button>
          <CopyText :value="String(row.value ?? '')" :label="t('settings.variables.value')" />
        </div>
        <span v-if="!row.is_secret && looksSecret(String(row.name ?? ''))" class="ak-badge is-warning">{{ t("settings.variables.notSecretWarning") }}</span>
      </template>
      <template #cell-description="{ row }">
        <Button size="sm" class="settings-value-btn" @click="openEdit(String(row.name ?? ''), 'description', String(row.description ?? ''), !!row.is_secret)">
          {{ row.description || "—" }}
        </Button>
      </template>
      <template #cell-delete="{ row }">
        <Button
          variant="danger"
          size="sm"
          :disabled="disabled"
          :loading="deleteVar.isPending.value"
          @click="askDelete(String(row.name ?? ''))"
        >
          {{ t("common.delete") }}
        </Button>
      </template>
    </DataTable>

    <div v-if="secrets?.length" class="settings-secrets">
      <span class="ak-muted">{{ t("settings.variables.coreSecrets") }}:</span>
      <span v-for="s in secrets" :key="s" class="ak-badge">{{ s }}</span>
    </div>

    <Modal :open="createOpen" :title="t('settings.variables.newVariable')" @update:open="(v: boolean) => (createOpen = v)">
      <FormField :label="t('settings.variables.name')">
        <input v-model="newName" class="ak-input" :placeholder="t('settings.variables.namePlaceholder')" />
      </FormField>
      <FormField :label="t('settings.variables.secret')">
        <Switch v-model="newSecret" />
      </FormField>
      <FormField :label="t('settings.variables.value')">
        <textarea v-model="newValue" class="ak-input" rows="3" />
      </FormField>
      <template #footer>
        <Button variant="secondary" @click="createOpen = false">{{ t("common.cancel") }}</Button>
        <Button primary :loading="create.isPending.value" :disabled="!newName.trim()" @click="submitCreate">
          {{ t("common.create") }}
        </Button>
      </template>
    </Modal>

    <Modal :open="editOpen" :title="editName" @update:open="(v: boolean) => (editOpen = v)">
      <FormField :label="editField === 'value' ? t('settings.variables.value') : t('settings.variables.description')">
        <textarea v-model="editValue" class="ak-input" rows="3" />
      </FormField>
      <template #footer>
        <Button variant="secondary" @click="editOpen = false">{{ t("common.cancel") }}</Button>
        <Button primary @click="saveEdit">{{ t("common.save") }}</Button>
      </template>
    </Modal>

    <ConfirmModal
      :open="confirmDialog.open.value"
      :title="confirmDialog.state.value.title"
      :message="confirmDialog.state.value.message"
      :confirm-label="confirmDialog.state.value.confirmLabel"
      :danger="confirmDialog.state.value.danger ?? true"
      @update:open="(open: boolean) => { if (!open) confirmDialog.close(); }"
      @confirm="confirmDialog.confirm"
    />
  </div>
</template>

<style scoped>
.settings-tab { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; min-width: 0; }
.settings-toolbar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; min-width: 0; }
.settings-cell-row { display: flex; align-items: center; gap: 6px; min-width: 0; flex-wrap: wrap; }
.settings-value-btn { max-width: 100%; overflow: hidden; text-overflow: ellipsis; }
.settings-secrets { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; min-width: 0; }
</style>
