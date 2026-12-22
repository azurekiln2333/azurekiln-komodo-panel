<script setup lang="ts">
import { computed, ref } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { useRead, useWrite, useInvalidate, useUser, useSetTitle } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button, ConfirmModal, DataTable, FormField, Modal, SearchInput, SectionCard, type DataTableColumn } from "@/ui";
import { filterBySplit, oidOf } from "@/components/permissions/utils";
import { useConfirmDialog } from "@/components/permissions/confirm-dialog";
import UserTypeBadge from "@/components/user/UserTypeBadge.vue";
import { useRouter } from "vue-router";

const { t } = useI18n();
const router = useRouter();
useSetTitle("settings.tabs.users");

const me = useUser().data;
const invalidate = useInvalidate();
const search = ref("");

const users = useRead("ListUsers", {}).data;
const groups = useRead("ListUserGroups", {}).data;

const filteredUsers = computed(() => filterBySplit(users.value ?? [], search.value, (u) => u.username));
const filteredGroups = computed(() => filterBySplit(groups.value ?? [], search.value, (g) => g.name));

const deleteUser = useWrite("DeleteUser", {
  onSuccess: () => { invalidate(["ListUsers"]); toast(t("settings.users.userDeleted"), "success"); },
});
const createLocalUser = useWrite("CreateLocalUser", {
  onSuccess: () => { invalidate(["ListUsers"]); toast(t("settings.users.userCreated"), "success"); localOpen.value = false; resetForms(); },
});
const createServiceUser = useWrite("CreateServiceUser", {
  onSuccess: () => { invalidate(["ListUsers"]); toast(t("settings.users.userCreated"), "success"); serviceOpen.value = false; resetForms(); },
});
const createGroup = useWrite("CreateUserGroup", {
  onSuccess: () => { invalidate(["ListUserGroups"]); toast(t("settings.users.groupCreated"), "success"); groupOpen.value = false; groupName.value = ""; },
});
const deleteGroup = useWrite("DeleteUserGroup", {
  onSuccess: () => { invalidate(["ListUserGroups"]); toast(t("settings.users.groupDeleted"), "success"); },
});

const localOpen = ref(false);
const serviceOpen = ref(false);
const groupOpen = ref(false);
const localUsername = ref("");
const localPassword = ref("");
const localConfirm = ref("");
const serviceUsername = ref("");
const groupName = ref("");

function resetForms() {
  localUsername.value = "";
  localPassword.value = "";
  localConfirm.value = "";
  serviceUsername.value = "";
}

const passwordMismatch = computed(
  () => localConfirm.value.length > 0 && localPassword.value !== localConfirm.value,
);

function deleteDisabled(userId: string) {
  const target = users.value?.find((u) => oidOf(u) === userId);
  if (!target) return true;
  if (!target.admin) return false;
  if (target.super_admin) return true;
  return !me.value?.super_admin;
}

function openUser(id: string) {
  if (id === oidOf(me.value)) router.push("/profile");
  else router.push(`/users/${id}`);
}
function openGroup(id: string) {
  router.push(`/user-groups/${id}`);
}

const groupColumns = computed<DataTableColumn[]>(() => [
  { key: "name", label: t("settings.users.name") },
  { key: "members", label: t("settings.users.members") },
  { key: "delete", label: t("common.delete") },
]);
const userColumns = computed<DataTableColumn[]>(() => [
  { key: "username", label: t("settings.users.username") },
  { key: "type", label: t("settings.users.type") },
  { key: "level", label: t("settings.users.level") },
  { key: "enabled", label: t("settings.users.enabled") },
  { key: "delete", label: t("common.delete") },
]);

function memberCount(row: Record<string, unknown>): number {
  const users = row.users;
  return Array.isArray(users) ? users.length : 0;
}

/** `DataTable` hands rows back as plain records. */
function groupRow(row: Record<string, unknown>): Types.UserGroup {
  return row as unknown as Types.UserGroup;
}
function userRow(row: Record<string, unknown>): Types.User {
  return row as unknown as Types.User;
}

function askDeleteGroup(group: Types.UserGroup) {
  confirmDialog.ask(
    {
      title: t("settings.users.deleteGroup"),
      message: group.name,
      confirmLabel: t("common.delete"),
    },
    () => deleteGroup.mutate({ id: oidOf(group) ?? "" }),
  );
}
function askDeleteUser(user: Types.User) {
  confirmDialog.ask(
    {
      title: t("settings.users.deleteUser"),
      message: user.username,
      confirmLabel: t("common.delete"),
    },
    () => deleteUser.mutate({ user: oidOf(user) ?? user.username }),
  );
}

const confirmDialog = useConfirmDialog();

const groupRows = computed(
  () => filteredGroups.value as unknown as Record<string, unknown>[],
);
const userRows = computed(
  () => filteredUsers.value as unknown as Record<string, unknown>[],
);
</script>

<template>
  <div class="settings-tab settings-tab-stack">
    <SectionCard :title="t('settings.users.userGroups')">
      <div class="settings-toolbar">
        <Button primary @click="groupOpen = true">{{ t("settings.users.newGroup") }}</Button>
        <SearchInput v-model="search" :placeholder="t('common.search')" />
      </div>
      <DataTable
        :rows="groupRows"
        :columns="groupColumns"
        :empty-text="t('common.empty')"
        clickable
        @row-click="(row: Record<string, unknown>) => openGroup(oidOf(groupRow(row)) ?? '')"
      >
        <template #cell-name="{ row }">{{ row.name }}</template>
        <template #cell-members="{ row }">
          {{ row.everyone ? t("settings.users.everyone") : memberCount(row) }}
        </template>
        <template #cell-delete="{ row }">
          <Button variant="danger" size="sm" :loading="deleteGroup.isPending.value" @click="askDeleteGroup(groupRow(row))">
            {{ t("common.delete") }}
          </Button>
        </template>
      </DataTable>
    </SectionCard>

    <SectionCard :title="t('settings.users.users')">
      <div class="settings-toolbar">
        <Button primary @click="localOpen = true">{{ t("settings.users.newLocalUser") }}</Button>
        <Button @click="serviceOpen = true">{{ t("settings.users.newServiceUser") }}</Button>
        <SearchInput v-model="search" :placeholder="t('common.search')" />
      </div>
      <DataTable
        :rows="userRows"
        :columns="userColumns"
        :empty-text="t('common.empty')"
        clickable
        @row-click="(row: Record<string, unknown>) => openUser(oidOf(userRow(row)) ?? '')"
      >
        <template #cell-username="{ row }">{{ row.username }}</template>
        <template #cell-type="{ row }">
          <UserTypeBadge :config="row.config as Types.UserConfig" />
        </template>
        <template #cell-level="{ row }">
          {{ row.super_admin ? t("users.levelSuperAdmin") : row.admin ? t("users.levelAdmin") : t("users.levelUser") }}
        </template>
        <template #cell-enabled="{ row }">
          <span class="ak-badge" :class="row.enabled ? 'is-success' : 'is-danger'">
            {{ row.enabled ? t("common.enabled") : t("common.disabled") }}
          </span>
        </template>
        <template #cell-delete="{ row }">
          <Button
            variant="danger"
            size="sm"
            :disabled="deleteDisabled(oidOf(userRow(row)) ?? '')"
            :loading="deleteUser.isPending.value"
            @click="askDeleteUser(userRow(row))"
          >
            {{ t("common.delete") }}
          </Button>
        </template>
      </DataTable>
    </SectionCard>

    <Modal :open="localOpen" :title="t('settings.users.newLocalUser')" @update:open="(v: boolean) => { localOpen = v; if (!v) resetForms(); }">
      <FormField :label="t('settings.users.username')">
        <input v-model="localUsername" class="ak-input" autocomplete="off" />
      </FormField>
      <FormField :label="t('settings.users.password')">
        <input v-model="localPassword" class="ak-input" type="password" autocomplete="new-password" />
      </FormField>
      <FormField :label="t('settings.users.confirmPassword')" :error="passwordMismatch ? t('settings.users.passwordMismatch') : undefined">
        <input v-model="localConfirm" class="ak-input" type="password" autocomplete="new-password" />
      </FormField>
      <template #footer>
        <Button variant="secondary" @click="localOpen = false">{{ t("common.cancel") }}</Button>
        <Button
          primary
          :loading="createLocalUser.isPending.value"
          :disabled="!localUsername.trim() || !localPassword || passwordMismatch"
          @click="createLocalUser.mutate({ username: localUsername, password: localPassword })"
        >
          {{ t("common.create") }}
        </Button>
      </template>
    </Modal>

    <Modal :open="serviceOpen" :title="t('settings.users.newServiceUser')" @update:open="(v: boolean) => { serviceOpen = v; if (!v) resetForms(); }">
      <FormField :label="t('settings.users.username')">
        <input v-model="serviceUsername" class="ak-input" autocomplete="off" />
      </FormField>
      <template #footer>
        <Button variant="secondary" @click="serviceOpen = false">{{ t("common.cancel") }}</Button>
        <Button
          primary
          :loading="createServiceUser.isPending.value"
          :disabled="!serviceUsername.trim()"
          @click="createServiceUser.mutate({ username: serviceUsername, description: '' })"
        >
          {{ t("common.create") }}
        </Button>
      </template>
    </Modal>

    <Modal :open="groupOpen" :title="t('settings.users.newGroup')" @update:open="(v: boolean) => (groupOpen = v)">
      <FormField :label="t('settings.users.name')">
        <input v-model="groupName" class="ak-input" autocomplete="off" />
      </FormField>
      <template #footer>
        <Button variant="secondary" @click="groupOpen = false">{{ t("common.cancel") }}</Button>
        <Button
          primary
          :loading="createGroup.isPending.value"
          :disabled="!groupName.trim()"
          @click="createGroup.mutate({ name: groupName })"
        >
          {{ t("common.create") }}
        </Button>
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
</style>
