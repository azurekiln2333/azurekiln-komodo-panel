<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { useRead, useWrite, useInvalidate, useUser, useSetTitle } from "@/lib/hooks";
import { tf } from "@/lib/i18n-fallback";
import { toast } from "@/lib/toast";
import { Button, ConfirmModal, CopyText, DataTable, FormField, Modal, SearchInput, SectionCard, Switch, type DataTableColumn } from "@/ui";
import { filterBySplit, oidOf } from "@/components/permissions/utils";
import { useConfirmDialog } from "@/components/permissions/confirm-dialog";

type ProviderType = "GitProvider" | "ImageRegistry";

const { t } = useI18n();
useSetTitle("settings.tabs.providers");

const user = useUser().data;
const disabled = computed(() => !user.value?.admin);
const invalidate = useInvalidate();

// ---------- Git accounts ----------
const gitSearch = ref("");
const gitAccounts = useRead("ListGitProviderAccounts", {}).data;
const filteredGit = computed(() =>
  filterBySplit(gitAccounts.value ?? [], gitSearch.value, (a) => `${a.domain ?? ""} ${a.username ?? ""}`),
);
const gitFromConfig = useRead("ListGitProvidersFromConfig", {}).data;

// ---------- Registry accounts ----------
const registrySearch = ref("");
const registryAccounts = useRead("ListImageRegistryAccounts", {}).data;
const filteredRegistry = computed(() =>
  filterBySplit(registryAccounts.value ?? [], registrySearch.value, (a) => `${a.domain ?? ""} ${a.username ?? ""}`),
);
const registryFromConfig = useRead("ListImageRegistriesFromConfig", {}).data;

const configEntries = computed(() => {
  const git = (gitFromConfig.value ?? []).flatMap((p) =>
    (p.accounts ?? []).map((acc) => ({ domain: p.domain, username: acc.username })),
  );
  const reg = (registryFromConfig.value ?? []).flatMap((p) =>
    (p.accounts ?? []).map((acc) => ({ domain: p.domain, username: acc.username })),
  );
  return { git, reg };
});

const updateGit = useWrite("UpdateGitProviderAccount", {
  onSuccess: () => { invalidate(["ListGitProviderAccounts"]); toast(t("settings.providers.updated"), "success"); },
});
const createGit = useWrite("CreateGitProviderAccount", {
  onSuccess: () => { invalidate(["ListGitProviderAccounts"]); toast(t("settings.providers.created"), "success"); newGitOpen.value = false; resetGitForm(); },
});
const deleteGit = useWrite("DeleteGitProviderAccount", {
  onSuccess: () => { invalidate(["ListGitProviderAccounts"]); toast(t("settings.providers.deleted"), "success"); },
});

const updateRegistry = useWrite("UpdateImageRegistryAccount", {
  onSuccess: () => { invalidate(["ListImageRegistryAccounts"]); toast(t("settings.providers.updated"), "success"); },
});
const createRegistry = useWrite("CreateImageRegistryAccount", {
  onSuccess: () => { invalidate(["ListImageRegistryAccounts"]); toast(t("settings.providers.created"), "success"); newRegOpen.value = false; resetRegForm(); },
});
const deleteRegistry = useWrite("DeleteImageRegistryAccount", {
  onSuccess: () => { invalidate(["ListImageRegistryAccounts"]); toast(t("settings.providers.deleted"), "success"); },
});

// ---------- Create/edit dialogs ----------
const newGitOpen = ref(false);
const gitDomain = ref("");
const gitHttps = ref(true);
const gitUsername = ref("");
const gitToken = ref("");
function resetGitForm() {
  gitDomain.value = "";
  gitHttps.value = true;
  gitUsername.value = "";
  gitToken.value = "";
}

const newRegOpen = ref(false);
const regDomain = ref("");
const regUsername = ref("");
const regToken = ref("");
function resetRegForm() {
  regDomain.value = "";
  regUsername.value = "";
  regToken.value = "";
}

// ---------- Inline edit ----------
const editOpen = ref(false);
const editType = ref<ProviderType>("GitProvider");
const editId = ref("");
const editField = ref<"domain" | "username" | "token">("domain");
const editValue = ref("");

/**
 * The freshest account record, from `GetGitProviderAccount` /
 * `GetImageRegistryAccount`. Opening the editor re-reads the row from Core
 * instead of trusting a list that may be one poll behind.
 */
const freshGit = useRead(
  "GetGitProviderAccount",
  () => ({ id: editType.value === "GitProvider" ? editId.value : "" }),
  {
    enabled: computed(
      () => editOpen.value && editType.value === "GitProvider" && !!editId.value,
    ),
  },
);
const freshRegistry = useRead(
  "GetImageRegistryAccount",
  () => ({ id: editType.value === "ImageRegistry" ? editId.value : "" }),
  {
    enabled: computed(
      () => editOpen.value && editType.value === "ImageRegistry" && !!editId.value,
    ),
  },
);

/** The freshly loaded account for the row being edited, once it arrives. */
const freshAccount = computed(() => {
  const account =
    editType.value === "GitProvider" ? freshGit.data.value : freshRegistry.data.value;
  if (!account) return undefined;
  return {
    domain: account.domain,
    username: account.username,
    token: account.token,
    https: "https" in account ? account.https : undefined,
  };
});

/** Fill the editor with the fresh values once Core answers. */
watch(freshAccount, (account) => {
  if (!account || !editOpen.value) return;
  if (editField.value === "domain") editValue.value = account.domain ?? "";
  else if (editField.value === "username") editValue.value = account.username ?? "";
  else editValue.value = account.token ?? "";
});

function openEdit(type: ProviderType, id: string, field: "domain" | "username" | "token", value: string) {
  editType.value = type;
  editId.value = id;
  editField.value = field;
  editValue.value = value;
  editOpen.value = true;
}
function saveEdit() {
  const patch: Record<string, unknown> = {};
  patch[editField.value] = editValue.value;
  if (editType.value === "GitProvider") {
    updateGit.mutate({ id: editId.value, account: patch as Types._PartialGitProviderAccount });
  } else {
    updateRegistry.mutate({ id: editId.value, account: patch as Types._PartialImageRegistryAccount });
  }
  editOpen.value = false;
}

const gitColumns = computed<DataTableColumn[]>(() => [
  { key: "domain", label: t("settings.providers.domain") },
  { key: "https", label: t("settings.providers.https") },
  { key: "username", label: t("settings.providers.username") },
  { key: "token", label: t("settings.providers.token") },
  { key: "delete", label: t("common.delete") },
]);
const regColumns = computed<DataTableColumn[]>(() => [
  { key: "domain", label: t("settings.providers.domain") },
  { key: "username", label: t("settings.providers.username") },
  { key: "token", label: t("settings.providers.token") },
  { key: "delete", label: t("common.delete") },
]);

const gitRows = computed(
  () => filteredGit.value as unknown as Record<string, unknown>[],
);
const regRows = computed(
  () => filteredRegistry.value as unknown as Record<string, unknown>[],
);

const confirmDialog = useConfirmDialog();

function askDeleteGit(id: string, domain: string) {
  confirmDialog.ask(
    { title: t("settings.providers.delete"), message: domain, confirmLabel: t("common.delete") },
    () => deleteGit.mutate({ id }),
  );
}
function askDeleteRegistry(id: string, domain: string) {
  confirmDialog.ask(
    { title: t("settings.providers.delete"), message: domain, confirmLabel: t("common.delete") },
    () => deleteRegistry.mutate({ id }),
  );
}
</script>

<template>
  <div class="settings-tab settings-tab-stack">
    <SectionCard :title="t('settings.providers.gitAccounts')">
      <div class="settings-toolbar">
        <Button primary :disabled="disabled" @click="newGitOpen = true">{{ t("settings.providers.newAccount") }}</Button>
        <SearchInput v-model="gitSearch" :placeholder="t('common.search')" />
      </div>
      <DataTable :rows="gitRows" :columns="gitColumns" :empty-text="t('common.empty')">
        <template #cell-domain="{ row }">
          <div class="settings-cell-row">
            <Button size="sm" :disabled="disabled" @click="openEdit('GitProvider', oidOf(row) ?? '', 'domain', String(row.domain ?? ''))">
              {{ row.domain || "—" }}
            </Button>
            <CopyText :value="String(row.domain ?? '')" :label="t('settings.providers.domain')" />
          </div>
        </template>
        <template #cell-https="{ row }">
          <Switch
            :model-value="!!row.https"
            :disabled="disabled"
            @update:model-value="(v: boolean) => updateGit.mutate({ id: oidOf(row) ?? '', account: { https: v } })"
          />
        </template>
        <template #cell-username="{ row }">
          <div class="settings-cell-row">
            <Button size="sm" :disabled="disabled" @click="openEdit('GitProvider', oidOf(row) ?? '', 'username', String(row.username ?? ''))">
              {{ row.username || "—" }}
            </Button>
            <CopyText :value="String(row.username ?? '')" :label="t('settings.providers.username')" />
          </div>
        </template>
        <template #cell-token="{ row }">
          <div class="settings-cell-row">
            <Button size="sm" :disabled="disabled" @click="openEdit('GitProvider', oidOf(row) ?? '', 'token', String(row.token ?? ''))">
              {{ row.token ? "*".repeat(String(row.token).length) : "—" }}
            </Button>
            <CopyText :value="String(row.token ?? '')" :label="t('settings.providers.token')" />
          </div>
        </template>
        <template #cell-delete="{ row }">
          <Button variant="danger" size="sm" :disabled="disabled" :loading="deleteGit.isPending.value" @click="askDeleteGit(oidOf(row) ?? '', String(row.domain ?? ''))">
            {{ t("common.delete") }}
          </Button>
        </template>
      </DataTable>

      <div v-if="configEntries.git.length" class="providers-from-config">
        <span class="ak-muted">{{ t("settings.providers.fromConfig") }}:</span>
        <span v-for="entry in configEntries.git" :key="`${entry.domain}-${entry.username}`" class="ak-badge">
          {{ entry.domain }} - {{ entry.username }}
        </span>
      </div>
    </SectionCard>

    <SectionCard :title="t('settings.providers.registryAccounts')">
      <div class="settings-toolbar">
        <Button primary :disabled="disabled" @click="newRegOpen = true">{{ t("settings.providers.newAccount") }}</Button>
        <SearchInput v-model="registrySearch" :placeholder="t('common.search')" />
      </div>
      <DataTable :rows="regRows" :columns="regColumns" :empty-text="t('common.empty')">
        <template #cell-domain="{ row }">
          <div class="settings-cell-row">
            <Button size="sm" :disabled="disabled" @click="openEdit('ImageRegistry', oidOf(row) ?? '', 'domain', String(row.domain ?? ''))">
              {{ row.domain || "—" }}
            </Button>
            <CopyText :value="String(row.domain ?? '')" :label="t('settings.providers.domain')" />
          </div>
        </template>
        <template #cell-username="{ row }">
          <div class="settings-cell-row">
            <Button size="sm" :disabled="disabled" @click="openEdit('ImageRegistry', oidOf(row) ?? '', 'username', String(row.username ?? ''))">
              {{ row.username || "—" }}
            </Button>
            <CopyText :value="String(row.username ?? '')" :label="t('settings.providers.username')" />
          </div>
        </template>
        <template #cell-token="{ row }">
          <div class="settings-cell-row">
            <Button size="sm" :disabled="disabled" @click="openEdit('ImageRegistry', oidOf(row) ?? '', 'token', String(row.token ?? ''))">
              {{ row.token ? "*".repeat(String(row.token).length) : "—" }}
            </Button>
            <CopyText :value="String(row.token ?? '')" :label="t('settings.providers.token')" />
          </div>
        </template>
        <template #cell-delete="{ row }">
          <Button variant="danger" size="sm" :disabled="disabled" :loading="deleteRegistry.isPending.value" @click="askDeleteRegistry(oidOf(row) ?? '', String(row.domain ?? ''))">
            {{ t("common.delete") }}
          </Button>
        </template>
      </DataTable>

      <div v-if="configEntries.reg.length" class="providers-from-config">
        <span class="ak-muted">{{ t("settings.providers.fromConfig") }}:</span>
        <span v-for="entry in configEntries.reg" :key="`${entry.domain}-${entry.username}`" class="ak-badge">
          {{ entry.domain }} - {{ entry.username }}
        </span>
      </div>
    </SectionCard>

    <Modal :open="newGitOpen" :title="t('settings.providers.newGitAccount')" @update:open="(v: boolean) => { newGitOpen = v; if (!v) resetGitForm(); }">
      <FormField :label="t('settings.providers.domain')">
        <input v-model="gitDomain" class="ak-input" placeholder="git.example.com" />
      </FormField>
      <FormField :label="t('settings.providers.https')">
        <Switch v-model="gitHttps" />
      </FormField>
      <FormField :label="t('settings.providers.username')">
        <input v-model="gitUsername" class="ak-input" />
      </FormField>
      <FormField :label="t('settings.providers.token')">
        <input v-model="gitToken" class="ak-input" type="password" autocomplete="new-password" />
      </FormField>
      <template #footer>
        <Button variant="secondary" @click="newGitOpen = false">{{ t("common.cancel") }}</Button>
        <Button
          primary
          :loading="createGit.isPending.value"
          :disabled="!gitDomain.trim()"
          @click="createGit.mutate({ account: { domain: gitDomain, https: gitHttps, username: gitUsername, token: gitToken } })"
        >
          {{ t("common.create") }}
        </Button>
      </template>
    </Modal>

    <Modal :open="newRegOpen" :title="t('settings.providers.newRegistryAccount')" @update:open="(v: boolean) => { newRegOpen = v; if (!v) resetRegForm(); }">
      <FormField :label="t('settings.providers.domain')">
        <input v-model="regDomain" class="ak-input" placeholder="registry.example.com" />
      </FormField>
      <FormField :label="t('settings.providers.username')">
        <input v-model="regUsername" class="ak-input" />
      </FormField>
      <FormField :label="t('settings.providers.token')">
        <input v-model="regToken" class="ak-input" type="password" autocomplete="new-password" />
      </FormField>
      <template #footer>
        <Button variant="secondary" @click="newRegOpen = false">{{ t("common.cancel") }}</Button>
        <Button
          primary
          :loading="createRegistry.isPending.value"
          :disabled="!regDomain.trim()"
          @click="createRegistry.mutate({ account: { domain: regDomain, username: regUsername, token: regToken } })"
        >
          {{ t("common.create") }}
        </Button>
      </template>
    </Modal>

    <Modal :open="editOpen" :title="`${t('settings.providers.edit')} · ${editField}`" @update:open="(v: boolean) => (editOpen = v)">
      <FormField :label="editField">
        <input v-model="editValue" class="ak-input" :type="editField === 'token' ? 'password' : 'text'" autocomplete="off" />
      </FormField>
      <p v-if="freshAccount" class="ak-muted ak-small providers-fresh">
        {{ tf("settings.providers.detailLoaded", "Latest account loaded from Core.") }}
      </p>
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
.settings-tab-stack { align-content: start; }
.settings-toolbar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; min-width: 0; }
.settings-cell-row { display: flex; align-items: center; gap: 6px; min-width: 0; flex-wrap: wrap; }
.providers-from-config { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; min-width: 0; }
.providers-fresh { margin: 0; }
</style>
