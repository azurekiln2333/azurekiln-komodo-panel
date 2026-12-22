<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { useRead, useWrite, useInvalidate, useUser, useSetTitle } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button, ConfirmModal, DataTable, SectionCard, Switch } from "@/ui";
import UserTypeBadge from "@/components/user/UserTypeBadge.vue";
import BasePermissionsSection from "@/components/permissions/BasePermissionsSection.vue";
import SpecificPermissionsSection from "@/components/permissions/SpecificPermissionsSection.vue";
import { oidOf } from "@/components/permissions/utils";
import { useConfirmDialog } from "@/components/permissions/confirm-dialog";
import { userGroupMembers } from "@/lib/user-group";
import { useRouter } from "vue-router";

const props = defineProps<{ id: string }>();
const { t } = useI18n();
const router = useRouter();
const invalidate = useInvalidate();

const me = useUser().data;
const groups = useRead("ListUserGroups", {}).data;
const users = useRead("ListUsers", {}).data;

const group = computed<Types.UserGroup | undefined>(() => groups.value?.find((g) => oidOf(g) === props.id));
useSetTitle(computed(() => group.value?.name ?? t("users.groupTitle")));

const notFound = computed(() => !!groups.value && !group.value);
const isAdminUser = computed(() => !!me.value?.admin);

const rename = useWrite("RenameUserGroup", {
  onSuccess: () => { invalidate(["ListUserGroups"]); toast(t("users.groupRenamed"), "success"); },
});
const setEveryone = useWrite("SetEveryoneUserGroup", {
  onSuccess: () => { invalidate(["ListUserGroups"]); toast(t("users.groupUpdated"), "success"); },
});
const addUser = useWrite("AddUserToUserGroup", {
  onSuccess: () => { invalidate(["ListUserGroups"]); toast(t("users.groupAdded"), "success"); },
});
const removeUser = useWrite("RemoveUserFromUserGroup", {
  onSuccess: () => { invalidate(["ListUserGroups"]); toast(t("users.groupRemoved"), "success"); },
});
const setUsers = useWrite("SetUsersInUserGroup", {
  onSuccess: () => { invalidate(["ListUserGroups"]); toast(t("users.groupUpdated"), "success"); },
});
const deleteGroup = useWrite("DeleteUserGroup", {
  onSuccess: () => { invalidate(["ListUserGroups"]); toast(t("users.groupDeleted"), "success"); router.push("/settings"); },
});

const renameOpen = ref(false);
const renameValue = ref("");
watch(group, (value) => { if (value) renameValue.value = value.name; }, { immediate: true });
function saveRename() {
  rename.mutate({ id: props.id, name: renameValue.value });
  renameOpen.value = false;
}

const memberUsers = computed(() =>
  (users.value ?? []).filter((u) => (group.value?.users ?? []).some((id) => id === oidOf(u))),
);
const availableUsers = computed(() =>
  (users.value ?? []).filter(
    (u) => !(group.value?.users ?? []).some((id) => id === oidOf(u)) && u.config.type !== "Workload",
  ),
);
const memberMemberships = memberUsers;

const columns = computed(() => [
  { key: "username", label: t("users.username") },
  { key: "type", label: t("users.type") },
  { key: "remove", label: t("common.remove") },
]);

const tableRows = computed(
  () => memberMemberships.value as unknown as Record<string, unknown>[],
);

function userOf(row: Record<string, unknown>): Types.User {
  return row as unknown as Types.User;
}

const { open: confirmOpen, state: confirmState, ask: askConfirm, close: closeConfirm, confirm: runConfirm } =
  useConfirmDialog();

function askDeleteGroup() {
  askConfirm(
    { title: t("users.deleteGroup"), message: group.value?.name, confirmLabel: t("common.delete"), danger: true },
    () => deleteGroup.mutate({ id: props.id }),
  );
}

function askRemoveUser(user: Types.User) {
  askConfirm(
    { title: t("users.removeFromGroup"), message: user.username, confirmLabel: t("common.remove"), danger: true },
    () => removeUser.mutate({ user_group: props.id, user: oidOf(user) ?? "" }),
  );
}

// Batch set users: replace the whole membership list at once.
const batchOpen = ref(false);
const batchSelection = ref<string[]>([]);
watch(group, (value) => { batchSelection.value = [...(value?.users ?? [])]; }, { immediate: true });
function saveBatch() {
  setUsers.mutate({ user_group: props.id, users: batchSelection.value });
  batchOpen.value = false;
}
function toggleBatch(id: string) {
  batchSelection.value = batchSelection.value.includes(id)
    ? batchSelection.value.filter((item) => item !== id)
    : [...batchSelection.value, id];
}
</script>

<template>
  <div class="user-group-page">
    <div v-if="notFound" class="ak-alert is-danger">{{ t("users.groupNotFound") }}</div>
    <div v-else-if="!isAdminUser" class="ak-alert is-danger">{{ t("users.adminOnly") }}</div>

    <template v-else-if="group">
      <div class="ak-card user-group-header">
        <div>
          <div class="user-group-title-row">
            <h2>{{ group.name }}</h2>
            <span class="ak-badge is-primary">{{ userGroupMembers(group) }}</span>
          </div>
          <p class="ak-muted ak-small">{{ t("users.groupTitle") }}</p>
        </div>
        <div class="user-group-actions">
          <Button variant="secondary" @click="renameOpen = true">{{ t("common.rename") }}</Button>
          <Button variant="danger" :loading="deleteGroup.isPending.value" @click="askDeleteGroup">
            {{ t("common.delete") }}
          </Button>
        </div>
      </div>

      <SectionCard :title="t('users.users')">
        <div class="settings-toolbar">
          <label class="inline-switch">
            <Switch
              :model-value="!!group.everyone"
              @update:model-value="(v: boolean) => setEveryone.mutate({ user_group: props.id, everyone: v })"
            />
            <span>{{ t("users.everyone") }}</span>
          </label>
          <Button v-if="!group.everyone" variant="secondary" @click="batchOpen = true">
            {{ t("users.setUsers") }}
          </Button>
          <select
            v-if="!group.everyone && availableUsers.length"
            class="ak-select user-group-add"
            @change="(e: Event) => { const v = (e.target as HTMLSelectElement).value; if (v) addUser.mutate({ user_group: props.id, user: v }); (e.target as HTMLSelectElement).value = ''; }"
          >
            <option value="">{{ t("users.addUser") }}</option>
            <option v-for="u in availableUsers" :key="oidOf(u)" :value="oidOf(u)">{{ u.username }}</option>
          </select>
        </div>
        <p v-if="group.everyone" class="ak-muted ak-small">{{ t("users.everyoneHint") }}</p>
        <DataTable v-else :rows="tableRows" :columns="columns" :empty-text="t('users.noUsers')">
          <template #cell-username="{ row }">{{ row.username }}</template>
          <template #cell-type="{ row }"><UserTypeBadge :config="userOf(row).config" /></template>
          <template #cell-remove="{ row }">
            <Button variant="danger" size="sm" :loading="removeUser.isPending.value" @click="askRemoveUser(userOf(row))">
              {{ t("common.remove") }}
            </Button>
          </template>
        </DataTable>
      </SectionCard>

      <BasePermissionsSection :user-target="{ type: 'UserGroup', id: props.id }" />
      <SpecificPermissionsSection :user-target="{ type: 'UserGroup', id: props.id }" />

      <div v-if="renameOpen" class="ak-modal-backdrop" @click.self="renameOpen = false">
        <div class="ak-modal is-sm">
          <div class="ak-modal-head"><h2>{{ t("common.rename") }}</h2></div>
          <div class="ak-modal-body">
            <input v-model="renameValue" class="ak-input" />
          </div>
          <div class="ak-modal-foot">
            <Button variant="secondary" @click="renameOpen = false">{{ t("common.cancel") }}</Button>
            <Button primary :loading="rename.isPending.value" @click="saveRename">{{ t("common.save") }}</Button>
          </div>
        </div>
      </div>

      <div v-if="batchOpen" class="ak-modal-backdrop" @click.self="batchOpen = false">
        <div class="ak-modal">
          <div class="ak-modal-head"><h2>{{ t("users.setUsers") }}</h2></div>
          <div class="ak-modal-body">
            <label v-for="u in users ?? []" :key="oidOf(u)" class="batch-user-row">
              <input
                type="checkbox"
                :checked="batchSelection.includes(oidOf(u) ?? '')"
                :disabled="u.config.type === 'Workload'"
                @change="toggleBatch(oidOf(u) ?? '')"
              />
              <span>{{ u.username }}</span>
              <UserTypeBadge :config="u.config" />
            </label>
          </div>
          <div class="ak-modal-foot">
            <Button variant="secondary" @click="batchOpen = false">{{ t("common.cancel") }}</Button>
            <Button primary :loading="setUsers.isPending.value" @click="saveBatch">{{ t("common.save") }}</Button>
          </div>
        </div>
      </div>
    </template>

    <ConfirmModal
      :open="confirmOpen"
      :title="confirmState.title"
      :message="confirmState.message"
      :confirm-label="confirmState.confirmLabel"
      :danger="confirmState.danger"
      @confirm="runConfirm"
      @update:open="(v: boolean) => { if (!v) closeConfirm(); }"
    />
  </div>
</template>

<style scoped>
.user-group-page { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; min-width: 0; }
.user-group-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding: 16px; min-width: 0; }
.user-group-header > div { min-width: 0; }
.user-group-title-row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; min-width: 0; }
.user-group-title-row h2 { overflow-wrap: anywhere; }
.user-group-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.settings-toolbar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; min-width: 0; }
.inline-switch { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: var(--text-2); }
.user-group-add { max-width: 260px; }
.batch-user-row { display: flex; align-items: center; gap: 8px; padding: 4px 0; flex-wrap: wrap; min-width: 0; }
</style>
