<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { useUser, useRead, useWrite, useInvalidate, useSetTitle } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button, ConfirmModal, DataTable, SectionCard, Switch } from "@/ui";
import UserHeader from "@/components/user/UserHeader.vue";
import BasePermissionsSection from "@/components/permissions/BasePermissionsSection.vue";
import SpecificPermissionsSection from "@/components/permissions/SpecificPermissionsSection.vue";
import LoginRecordsTable from "@/components/common/LoginRecordsTable.vue";
import ApiKeysSection from "@/components/credentials/ApiKeysSection.vue";
import SigningKeysSection from "@/components/credentials/SigningKeysSection.vue";
import { asRow, asRows, oidOf } from "@/components/permissions/utils";
import { useConfirmDialog } from "@/components/permissions/confirm-dialog";
import { useRouter } from "vue-router";

const props = defineProps<{ id: string }>();
const { t } = useI18n();
const router = useRouter();
const invalidate = useInvalidate();

const me = useUser().data;
const users = useRead("ListUsers", {}).data;
const groups = useRead("ListUserGroups", {}).data;

const user = computed<Types.User | undefined>(() => users.value?.find((u) => oidOf(u) === props.id));
useSetTitle(computed(() => user.value?.username ?? t("users.title")));

const workload = computed(() =>
  user.value?.config.type === "Workload" ? user.value.config.data : undefined,
);

const isSelf = computed(() => oidOf(user.value) === oidOf(me.value));
const isService = computed(() => user.value?.config.type === "Service");
const isAdminUser = computed(() => !!me.value?.admin);
const notFound = computed(() => !users.value || (!!users.value && !user.value));

// Admin controls
const manageable = computed(
  () =>
    !workload.value &&
    !isSelf.value &&
    isAdminUser.value &&
    (!user.value?.admin || (!user.value?.super_admin && !!me.value?.super_admin)),
);

const endSessions = useWrite("EndUserSessions", {
  onSuccess: () => {
    toast(t("users.sessionsEnded"), "success");
  },
});
const updateBase = useWrite("UpdateUserBasePermissions", {
  onSuccess: () => { invalidate(["FindUser"], ["ListUsers"]); toast(t("users.updated"), "success"); },
});
const updateAdmin = useWrite("UpdateUserAdmin", {
  onSuccess: () => { invalidate(["FindUser"], ["ListUsers"]); toast(t("users.updated"), "success"); },
});
const updateDescription = useWrite("UpdateServiceUserDescription", {
  onSuccess: () => { invalidate(["ListUsers"]); toast(t("users.updated"), "success"); },
});
const addToGroup = useWrite("AddUserToUserGroup", {
  onSuccess: () => { invalidate(["ListUserGroups"]); toast(t("users.groupAdded"), "success"); },
});
const removeFromGroup = useWrite("RemoveUserFromUserGroup", {
  onSuccess: () => { invalidate(["ListUserGroups"]); toast(t("users.groupRemoved"), "success"); },
});

const memberGroups = computed(() => (groups.value ?? []).filter((g) => g.users?.includes(props.id)));
const availableGroups = computed(() => (groups.value ?? []).filter((g) => !g.users?.includes(props.id)));

const descriptionOpen = ref(false);
const descriptionValue = ref("");
watch(
  () => user.value?.config,
  (config) => {
    if (config?.type === "Service") descriptionValue.value = config.data.description ?? "";
  },
  { immediate: true },
);
function saveDescription() {
  if (!user.value) return;
  updateDescription.mutate({ username: user.value.username, description: descriptionValue.value });
  descriptionOpen.value = false;
}

const groupColumns = computed(() => [
  { key: "name", label: t("users.groupName") },
  { key: "remove", label: t("common.remove") },
]);

const memberRows = computed(() => asRows(memberGroups.value));

const confirmDialog = useConfirmDialog();

const serviceDescription = computed(() =>
  user.value?.config.type === "Service" ? user.value.config.data.description : undefined,
);

function onSelectGroupAdd(event: Event) {
  const select = event.target as HTMLSelectElement;
  const value = select.value;
  if (value) addToGroup.mutate({ user_group: value, user: props.id });
  select.value = "";
}

function removeGroup(group: Types.UserGroup) {
  confirmDialog.ask(
    {
      title: t("users.removeFromGroup"),
      message: group.name,
      confirmLabel: t("common.remove"),
    },
    () => removeFromGroup.mutate({ user_group: oidOf(group) ?? "", user: props.id }),
  );
}

function askEndSessions() {
  if (!user.value) return;
  confirmDialog.ask(
    { title: t("users.endSessions"), message: user.value.username, confirmLabel: t("users.endSessions") },
    () => endSessions.mutate({ user: props.id }),
  );
}

function askToggleEnabled() {
  const target = user.value;
  if (!target) return;
  const title = target.enabled ? t("users.disableUser") : t("users.enableUser");
  confirmDialog.ask({ title, message: target.username, confirmLabel: title }, () =>
    updateBase.mutate({ user_id: props.id, enabled: !target.enabled }),
  );
}

function askToggleAdmin() {
  const target = user.value;
  if (!target) return;
  const title = target.admin ? t("users.takeAdmin") : t("users.makeAdmin");
  confirmDialog.ask({ title, message: target.username, confirmLabel: title }, () =>
    updateAdmin.mutate({ user_id: props.id, admin: !target.admin }),
  );
}
</script>

<template>
  <div class="user-page">
    <div v-if="notFound" class="ak-alert is-danger">{{ t("users.notFound") }}</div>
    <div v-else-if="!isAdminUser" class="ak-alert is-danger">{{ t("users.adminOnly") }}</div>

    <template v-else-if="user">
      <UserHeader :user="user">
        <template #actions>
          <Button variant="ghost" @click="router.push('/settings')">{{ t("common.back") }}</Button>
        </template>
      </UserHeader>

      <div v-if="workload" class="ak-alert is-info workload-notice">
        <div>
          <p>{{ t("users.workloadNotice") }}</p>
          <RouterLink v-if="me?.super_admin" :to="`/settings/trusted-issuers/${workload.issuer_id}`" class="ak-link">
            <b>{{ t("users.manageTrustedIssuer") }}</b>
          </RouterLink>
          <p v-else class="ak-muted">{{ t("users.superAdminOnly") }}</p>
        </div>
      </div>

      <SectionCard v-if="manageable" :title="t('users.permissions')">
        <div class="user-admin-actions">
          <Button variant="danger" :loading="endSessions.isPending.value" @click="askEndSessions">
            {{ t("users.endSessions") }}
          </Button>
          <Button :variant="user.enabled ? 'danger' : 'secondary'" @click="askToggleEnabled">
            {{ user.enabled ? t("users.disableUser") : t("users.enableUser") }}
          </Button>
          <Button :variant="user.admin ? 'danger' : 'secondary'" @click="askToggleAdmin">
            {{ user.admin ? t("users.takeAdmin") : t("users.makeAdmin") }}
          </Button>
          <template v-if="!user.admin">
            <label class="inline-switch">
              <Switch
                :model-value="!!user.create_server_permissions"
                @update:model-value="(v: boolean) => updateBase.mutate({ user_id: props.id, create_servers: v })"
              />
              <span>{{ t("users.createServerPermission") }}</span>
            </label>
            <label class="inline-switch">
              <Switch
                :model-value="!!user.create_build_permissions"
                @update:model-value="(v: boolean) => updateBase.mutate({ user_id: props.id, create_builds: v })"
              />
              <span>{{ t("users.createBuildPermission") }}</span>
            </label>
          </template>
        </div>
      </SectionCard>

      <SectionCard v-if="isService" :title="t('users.serviceUserDescription')">
        <div class="user-description-row">
          <p class="ak-muted">{{ serviceDescription || t('users.noDescription') }}</p>
          <Button variant="secondary" @click="descriptionOpen = true">{{ t("common.edit") }}</Button>
        </div>
        <div v-if="descriptionOpen" class="user-description-edit">
          <textarea v-model="descriptionValue" class="ak-input" rows="3" />
          <div class="user-description-actions">
            <Button variant="secondary" @click="descriptionOpen = false">{{ t("common.cancel") }}</Button>
            <Button primary :loading="updateDescription.isPending.value" @click="saveDescription">{{ t("common.save") }}</Button>
          </div>
        </div>
      </SectionCard>

      <SigningKeysSection v-if="isService" :user-id="props.id" />
      <ApiKeysSection v-if="isService" :user-id="props.id" />

      <SectionCard v-if="user.enabled && !user.admin" :title="t('users.groups')">
        <DataTable :rows="memberRows" :columns="groupColumns" :empty-text="t('users.noGroups')">
          <template #cell-name="{ row }">
            <RouterLink :to="`/user-groups/${oidOf(asRow<Types.UserGroup>(row)) ?? ''}`" class="ak-link">{{ row.name }}</RouterLink>
          </template>
          <template #cell-remove="{ row }">
            <Button
              variant="danger"
              size="sm"
              :disabled="!!workload"
              :loading="removeFromGroup.isPending.value"
              @click="removeGroup(asRow<Types.UserGroup>(row))"
            >
              {{ t("common.remove") }}
            </Button>
          </template>
        </DataTable>
        <div v-if="!workload && availableGroups.length" class="user-add-group">
          <select class="ak-select" @change="onSelectGroupAdd">
            <option value="">{{ t("users.addToGroup") }}</option>
            <option v-for="g in availableGroups" :key="oidOf(g)" :value="oidOf(g)">{{ g.name }}</option>
          </select>
        </div>
      </SectionCard>

      <template v-if="user.enabled && !user.admin && !workload">
        <BasePermissionsSection :user-target="{ type: 'User', id: props.id }" />
        <SpecificPermissionsSection :user-target="{ type: 'User', id: props.id }" />
      </template>

      <LoginRecordsTable v-if="isAdminUser" :user="props.id" />
    </template>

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
.user-page { display: grid; gap: 16px; min-width: 0; }
.user-admin-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; min-width: 0; }
.inline-switch { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: var(--text-2); }
.user-description-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; min-width: 0; }
.user-description-row p { margin: 0; min-width: 0; overflow-wrap: anywhere; }
.user-description-edit { display: grid; gap: 8px; }
.user-description-actions { display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap; }
.user-add-group { margin-top: 10px; max-width: 280px; min-width: 0; }
.workload-notice { align-items: flex-start; }
</style>
