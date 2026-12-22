<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { useRead, useWrite, useInvalidate, useSetTitle } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button, ConfirmModal, DataTable, ExpirySelect, FormField, Modal, RevealOnce, SearchInput, SectionCard, Switch, TagsSelector, type DataTableColumn } from "@/ui";
import { asRow, asRows, filterBySplit, fmtDateWithMinutes } from "@/components/permissions/utils";
import { useConfirmDialog } from "@/components/permissions/confirm-dialog";
import ResourceSelector from "@/resources/shared/ResourceSelector.vue";

const { t } = useI18n();
useSetTitle("settings.tabs.onboard");

const invalidate = useInvalidate();
const keys = useRead("ListOnboardingKeys", {}).data;
const tags = useRead("ListTags", {}).data;
const search = ref("");
const filtered = computed(() => filterBySplit(keys.value ?? [], search.value, (k) => k.name ?? ""));

const updateKey = useWrite("UpdateOnboardingKey", {
  onSuccess: () => { invalidate(["ListOnboardingKeys"]); toast(t("settings.onboard.updated"), "success"); },
});
const deleteKey = useWrite("DeleteOnboardingKey", {
  onSuccess: () => { invalidate(["ListOnboardingKeys"]); toast(t("settings.onboard.deleted"), "success"); },
});
const createKey = useWrite("CreateOnboardingKey", {
  onSuccess: (res) => {
    invalidate(["ListOnboardingKeys"]);
    toast(t("settings.onboard.created"), "success");
    createdPrivateKey.value = res.private_key;
    createOpen.value = false;
    name.value = "";
    privateKey.value = "";
    expires.value = 1;
    created.value = true;
  },
});

const createOpen = ref(false);
const created = ref(false);
const createdPrivateKey = ref("");
const name = ref("");
const privateKey = ref("");
const expires = ref<number | null>(1);
const privileged = ref(false);
const createBuilder = ref(false);

const expiryOptions: (number | null)[] = [1, 7, 30, null];

function submitCreate() {
  createKey.mutate({
    name: name.value,
    expires: expiresAtMs(expires.value),
    private_key: privateKey.value || undefined,
    privileged: privileged.value,
    create_builder: createBuilder.value,
  });
}
function expiresAtMs(days: number | null) {
  if (days === null) return 0;
  return Date.now() + days * 24 * 60 * 60 * 1000;
}

function closeCreated() {
  created.value = false;
  createdPrivateKey.value = "";
}

function expiryBadge(key: Types.OnboardingKey) {
  if (!key.expires) return "never";
  return key.expires <= Date.now() ? "expired" : "active";
}

const columns = computed<DataTableColumn[]>(() => [
  { key: "name", label: t("settings.onboard.name") },
  { key: "copy_server", label: t("settings.onboard.template") },
  { key: "tags", label: t("settings.onboard.tags") },
  { key: "privileged", label: t("settings.onboard.privileged") },
  { key: "create_builder", label: t("settings.onboard.createBuilder") },
  { key: "enabled", label: t("settings.onboard.enabled") },
  { key: "expires", label: t("settings.onboard.expires") },
  { key: "delete", label: t("common.delete") },
]);

const rows = computed(() => asRows(filtered.value));

/** The typed key behind a `DataTable` row. */
function keyOf(row: Record<string, unknown>): Types.OnboardingKey {
  return asRow<Types.OnboardingKey>(row);
}

/** Tag options for `TagsSelector`, from the tag list read from Core. */
const tagOptions = computed(() =>
  (tags.value ?? []).map((tag) => ({
    id: tag._id?.$oid ?? tag.name,
    name: tag.name,
    color: tag.color,
  })),
);
const nameEdits = reactive<Record<string, string>>({});
function onNameBlur(key: Types.OnboardingKey) {
  const edited = nameEdits[key.public_key];
  if (edited !== undefined && edited !== (key.name ?? "")) {
    updateKey.mutate({ public_key: key.public_key, name: edited });
  }
}

const tagsEdits = reactive<Record<string, string[]>>({});
function tagNames(key: Types.OnboardingKey): string[] {
  return tagsEdits[key.public_key] ?? key.tags ?? [];
}
function updateTags(key: Types.OnboardingKey, names: string[]) {
  tagsEdits[key.public_key] = names;
  updateKey.mutate({ public_key: key.public_key, tags: names });
}

/** Selected row values, as `TagsSelector` expects option ids. */
function selectedTags(row: Record<string, unknown>): string[] {
  return tagNames(keyOf(row));
}

const confirmDialog = useConfirmDialog();

function askDelete(key: Types.OnboardingKey) {
  confirmDialog.ask(
    {
      title: t("settings.onboard.delete"),
      message: key.name ?? key.public_key,
      confirmLabel: t("common.delete"),
    },
    () => deleteKey.mutate({ public_key: key.public_key }),
  );
}
</script>

<template>
  <div class="settings-tab">
    <SectionCard :title="t('settings.onboard.title')">
      <div class="settings-toolbar">
        <Button primary @click="createOpen = true">{{ t("settings.onboard.newKey") }}</Button>
        <SearchInput v-model="search" :placeholder="t('common.search')" />
      </div>

      <DataTable :rows="rows" :columns="columns" row-key="public_key" :empty-text="t('common.empty')">
        <template #cell-name="{ row }">
          <input
            class="ak-input"
            :value="nameEdits[String(row.public_key ?? '')] ?? row.name ?? ''"
            @input="(e: Event) => { const k = keyOf(row); nameEdits[k.public_key] = (e.target as HTMLInputElement).value; }"
            @blur="onNameBlur(keyOf(row))"
            @keydown.enter="(e: KeyboardEvent) => (e.target as HTMLInputElement).blur()"
          />
        </template>
        <template #cell-copy_server="{ row }">
          <ResourceSelector
            type="Server"
            :selected="String(row.copy_server ?? '')"
            :templates="Types.TemplatesQueryBehavior.Include"
            @select="(id: string) => updateKey.mutate({ public_key: String(row.public_key ?? ''), copy_server: id })"
          />
        </template>
        <template #cell-tags="{ row }">
          <TagsSelector
            :model-value="selectedTags(row)"
            :options="tagOptions"
            @update:model-value="(names: string[]) => updateTags(keyOf(row), names)"
          />
        </template>
        <template #cell-privileged="{ row }">
          <Switch
            :model-value="!!row.privileged"
            @update:model-value="(v: boolean) => updateKey.mutate({ public_key: String(row.public_key ?? ''), privileged: v })"
          />
        </template>
        <template #cell-create_builder="{ row }">
          <Switch
            :model-value="!!row.create_builder"
            @update:model-value="(v: boolean) => updateKey.mutate({ public_key: String(row.public_key ?? ''), create_builder: v })"
          />
        </template>
        <template #cell-enabled="{ row }">
          <Switch
            :model-value="expiryBadge(keyOf(row)) === 'expired' ? false : !!row.enabled"
            :disabled="expiryBadge(keyOf(row)) === 'expired'"
            @update:model-value="(v: boolean) => updateKey.mutate({ public_key: String(row.public_key ?? ''), enabled: v })"
          />
        </template>
        <template #cell-expires="{ row }">
          <span class="ak-badge" :class="expiryBadge(keyOf(row)) === 'expired' ? 'is-danger' : expiryBadge(keyOf(row)) === 'active' ? 'is-primary' : ''">
            {{ row.expires ? fmtDateWithMinutes(new Date(Number(row.expires))) : t("settings.onboard.never") }}
          </span>
        </template>
        <template #cell-delete="{ row }">
          <Button
            variant="danger"
            size="sm"
            :loading="deleteKey.isPending.value"
            @click="askDelete(keyOf(row))"
          >
            {{ t("common.delete") }}
          </Button>
        </template>
      </DataTable>
    </SectionCard>

    <Modal :open="createOpen" :title="t('settings.onboard.newKey')" @update:open="(v: boolean) => (createOpen = v)">
      <FormField :label="t('settings.onboard.name')">
        <input v-model="name" class="ak-input" :placeholder="t('settings.onboard.optional')" />
      </FormField>
      <FormField :label="t('settings.onboard.preExistingKey')" :hint="t('settings.onboard.preExistingKeyHint')">
        <input v-model="privateKey" class="ak-input" type="password" :placeholder="t('settings.onboard.optional')" />
      </FormField>
      <ExpirySelect :options="expiryOptions" :model-value="expires" @update:model-value="(v: number | null) => (expires = v)" />
      <FormField :label="t('settings.onboard.privileged')">
        <Switch v-model="privileged" />
      </FormField>
      <FormField :label="t('settings.onboard.createBuilder')">
        <Switch v-model="createBuilder" />
      </FormField>
      <template #footer>
        <Button variant="secondary" @click="createOpen = false">{{ t("common.cancel") }}</Button>
        <Button primary :loading="createKey.isPending.value" @click="submitCreate">{{ t("common.create") }}</Button>
      </template>
    </Modal>

    <Modal :open="created" :title="t('settings.onboard.keyCreated')" @update:open="(v: boolean) => { if (!v) closeCreated(); }">
      <p class="ak-muted">{{ t("settings.onboard.revealMessage") }}</p>
      <RevealOnce :value="createdPrivateKey" />
      <template #footer>
        <Button primary @click="closeCreated">{{ t("common.done") }}</Button>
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
</style>
