<script setup lang="ts">
/**
 * API keys of the signed-in user (or, with `userId`, of a service
 * user: the admin's view over `ListApiKeysForServiceUser` /
 * `CreateApiKeyForServiceUser`).
 *
 * A key is named, optionally expires, and held to source IPs; its
 * secret is shown exactly once when it is created. The list matches
 * Komodo's credential table: enable/disable, rename, CIDR whitelist,
 * expiry and delete.
 */
import { computed, ref } from "vue";
import { Check, KeyRound, Pencil, Plus, Trash2 } from "@/ui/ak-icons";
import {
  Button,
  CidrWhitelistInput,
  ConfirmModal,
  CopyText,
  DataTable,
  EmptyState,
  FormField,
  Modal,
  Panel,
  RevealOnce,
  Switch,
  type DataTableColumn,
} from "@/ui";
import { useI18n } from "@/i18n";
import { useRead, useWrite, useInvalidate } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { authManage, type RequestError } from "@/lib/auth-state";
import {
  API_KEY_EXPIRY_DAYS,
  expiresAt,
  type ExpiryDays,
} from "@/lib/expiry";
import { keyNameError } from "@/lib/key-name";
import { Types } from "@/api/komodo-client";

const { t } = useI18n();

const props = defineProps<{
  /** For service user API keys: the user id it belongs to. */
  userId?: string;
}>();

/** A row of the table: the key is its id, as Komodo's table does. */
interface ApiKeyRow extends Types.ApiKey {
  id: string;
}

const keysQuery = useRead(
  props.userId ? "ListApiKeysForServiceUser" : "ListApiKeys",
  props.userId ? { user: props.userId } : {},
);

const rows = computed<ApiKeyRow[]>(() =>
  (keysQuery.data.value ?? []).map((key: Types.ApiKey) => ({
    ...key,
    id: key.key,
  })),
);

const invalidate = useInvalidate();
function refresh() {
  invalidate(props.userId ? ["ListApiKeysForServiceUser"] : ["ListApiKeys"]);
}

const { mutateAsync: updateKey } = useWrite("UpdateApiKey", {
  onSuccess: refresh,
});
const { mutateAsync: serviceCreate } = useWrite(
  "CreateApiKeyForServiceUser",
  { onSuccess: refresh },
);
const { mutateAsync: serviceDelete } = useWrite(
  "DeleteApiKeyForServiceUser",
  { onSuccess: refresh },
);

/** Localized name error, empty while the name is fine. */
const nameError = computed(() => {
  const err = keyNameError(name.value);
  if (!err) return "";
  return /name/i.test(err) ? t("credentials.nameInvalid") : err;
});

function messageOf(e: unknown): string {
  // A refused login re-latches the token; `core`'s message is shown as-is.
  const detail = (e as Partial<RequestError> | undefined)?.result?.error;
  return detail || t("credentials.updateError");
}

// ── create ─────────────────────────────────────────────────────────

const createOpen = ref(false);
const name = ref("");
const expires = ref<ExpiryDays>(90);
const cidrWhitelist = ref<string[]>([]);
const created = ref<Types.CreateApiKeyResponse>();
const submitting = ref(false);

/** The secret shown once must not vanish on a stray click or Escape. */
const heldOpen = computed(() => !!created.value);

function openCreate() {
  name.value = "";
  expires.value = 90;
  cidrWhitelist.value = [];
  created.value = undefined;
  createOpen.value = true;
}

function closeCreate() {
  createOpen.value = false;
  created.value = undefined;
  name.value = "";
  expires.value = 90;
  cidrWhitelist.value = [];
}

async function createKey() {
  if (nameError.value || submitting.value) return;
  submitting.value = true;
  const data = {
    name: name.value,
    expires: expiresAt(expires.value),
    cidr_whitelist: cidrWhitelist.value,
  };
  try {
    const res = props.userId
      ? ((await serviceCreate({
          user_id: props.userId,
          ...data,
        })) as Types.CreateApiKeyResponse)
      : await authManage("CreateApiKey", data);
    refresh();
    created.value = res as Types.CreateApiKeyResponse;
  } catch (e) {
    toast(messageOf(e), "error");
  } finally {
    submitting.value = false;
  }
}

// ── edit (name / expiry / cidr) ────────────────────────────────────

const editOpen = ref(false);
const editingKey = ref<ApiKeyRow | null>(null);
const editName = ref("");
const editExpires = ref<ExpiryDays>(90);
const editCidr = ref<string[]>([]);

const editNameError = computed(() => {
  const err = keyNameError(editName.value);
  if (!err) return "";
  return /name/i.test(err) ? t("credentials.nameInvalid") : err;
});

function openEdit(row: ApiKeyRow) {
  editingKey.value = row;
  editName.value = row.name;
  editExpires.value = daysUntil(row.expires);
  editCidr.value = [...(row.cidr_whitelist ?? [])];
  editOpen.value = true;
}

/** Days until `expires` (0 = never), mapped onto the select options. */
function daysUntil(expiresTs: number): ExpiryDays {
  if (!expiresTs) return null;
  const days = Math.round((expiresTs - Date.now()) / 86_400_000);
  if (days <= 0) return API_KEY_EXPIRY_DAYS[0];
  let closest: ExpiryDays = null;
  let best = Infinity;
  for (const option of API_KEY_EXPIRY_DAYS) {
    const value = option === null ? Infinity : option;
    const diff = Math.abs(value - days);
    if (diff < best) {
      best = diff;
      closest = option;
    }
  }
  return closest;
}

async function saveEdit() {
  const row = editingKey.value;
  if (!row || editNameError.value) return;
  try {
    // One update call carries every field the dialog edits.
    await updateKey({
      key: row.key,
      name: editName.value,
      cidr_whitelist: editCidr.value,
    });
    toast(t("common.saved"), "success");
    editOpen.value = false;
  } catch (e) {
    toast(messageOf(e), "error");
  }
}

// ── toggle enabled ─────────────────────────────────────────────────

const toggling = ref<string | null>(null);

async function toggleEnabled(row: ApiKeyRow) {
  toggling.value = row.key;
  try {
    await updateKey({ key: row.key, enabled: !row.enabled });
    refresh();
  } catch (e) {
    toast(messageOf(e), "error");
  } finally {
    toggling.value = null;
  }
}

// ── delete ─────────────────────────────────────────────────────────

const deleteTarget = ref<ApiKeyRow | null>(null);
const deleting = ref(false);

async function doDelete() {
  const row = deleteTarget.value;
  if (!row || deleting.value) return;
  deleting.value = true;
  try {
    if (props.userId) {
      await serviceDelete({ key: row.key });
    } else {
      await authManage("DeleteApiKey", { key: row.key });
    }
    toast(t("credentials.apiKeyDeleted"), "success");
    refresh();
  } catch (e) {
    toast(messageOf(e), "error");
  } finally {
    deleting.value = false;
    deleteTarget.value = null;
  }
}

// ── table columns ──────────────────────────────────────────────────

function formatDate(ts: number | undefined): string {
  return ts ? new Date(ts).toLocaleString() : "—";
}

function formatExpiry(ts: number | undefined): string {
  if (!ts) return t("credentials.never");
  const formatted = new Date(ts).toLocaleDateString();
  return ts < Date.now()
    ? `${formatted} (${t("credentials.expired")})`
    : formatted;
}

const columns = computed<DataTableColumn[]>(() => [
  { key: "key", label: t("credentials.apiKeyKey") },
  { key: "name", label: t("credentials.name") },
  { key: "enabled", label: t("common.enabled") },
  { key: "expires", label: t("credentials.expires") },
  { key: "cidr", label: t("credentials.cidrWhitelist") },
  { key: "created", label: t("credentials.created") },
  { key: "actions", label: t("common.actions") },
]);

const tableRows = computed(
  () => rows.value as unknown as Record<string, unknown>[],
);

function rowOf(row: Record<string, unknown>): ApiKeyRow {
  return row as unknown as ApiKeyRow;
}

/** The expiry select options, localized. */
const expiryOptions = computed(() =>
  API_KEY_EXPIRY_DAYS.map((days) => ({
    value: days === null ? "null" : String(days),
    label:
      days === null
        ? t("credentials.never")
        : days % 365 === 0
          ? t("common.yearsCount", { count: days / 365 })
          : t("common.daysCount", { count: days }),
  })),
);

function selectedDays(value: string): ExpiryDays {
  return value === "null" ? null : Number(value);
}
</script>

<template>
  <Panel
    class="credentials-section"
    :title="t('credentials.apiKeys')"
    :description="t('credentials.apiKeysDescription')"
  >
    <template #actions>
      <Button variant="primary" @click="openCreate">
            <template #icon-left><Plus :size="16" aria-hidden="true" /></template>
        {{ t("credentials.newApiKey") }}
      </Button>
    </template>

    <p v-if="keysQuery.isPending.value" class="credentials-loading">
      {{ t("common.loading") }}
    </p>

    <div v-else-if="rows.length" class="credentials-table-wrap">
      <DataTable :rows="tableRows" :columns="columns" row-key="key">
        <template #cell-key="{ row }">
          <CopyText :value="String(row.key ?? '')" :label="t('credentials.apiKeyKey')" />
        </template>
        <template #cell-name="{ row }">{{ row.name || "—" }}</template>
        <template #cell-enabled="{ row }">
          <Switch
            :model-value="!!row.enabled"
            :disabled="toggling === row.key"
            :aria-label="t('credentials.enabledTooltip')"
            @update:model-value="toggleEnabled(rowOf(row))"
          />
        </template>
        <template #cell-expires="{ row }">{{ formatExpiry(rowOf(row).expires) }}</template>
        <template #cell-cidr="{ row }">
          {{ rowOf(row).cidr_whitelist?.length ? rowOf(row).cidr_whitelist?.join(", ") : t("credentials.cidrEmpty") }}
        </template>
        <template #cell-created="{ row }">{{ formatDate(rowOf(row).created_at) }}</template>
        <template #cell-actions="{ row }">
          <div class="row-actions">
            <Button
              variant="ghost"
              size="sm"
              :title="t('credentials.editName')"
              :aria-label="t('credentials.editName')"
              @click="openEdit(rowOf(row))"
            >
              <Pencil :size="14" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              :title="t('common.delete')"
              :aria-label="t('common.delete')"
              @click="deleteTarget = rowOf(row)"
            >
              <Trash2 :size="14" />
            </Button>
          </div>
        </template>
      </DataTable>
    </div>

    <EmptyState
      v-else
      :title="t('credentials.noKeys')"
      :description="t('credentials.apiKeysDescription')"
    >
          <template #icon><KeyRound :size="24" aria-hidden="true" /></template>
        </EmptyState>

    <!-- Create modal -->
    <Modal
      :open="createOpen"
      :title="
        created
          ? t('credentials.apiKeyCreated')
          : props.userId
            ? t('credentials.createApiKeyForServiceUser')
            : t('credentials.createApiKey')
      "
      :close-on-click-outside="!heldOpen"
      :close-on-escape="!heldOpen"
      :show-close="!heldOpen"
      size="lg"
      @close="closeCreate"
    >
      <form v-if="!created" class="credential-form" @submit.prevent="createKey">
        <FormField v-slot="{ id }" :label="t('credentials.name')" :error="nameError">
          <input
            :id="id"
            v-model="name"
            class="ak-input"
            type="text"
            :placeholder="t('credentials.namePlaceholder')"
            :aria-invalid="!!nameError"
          />
        </FormField>

        <FormField v-slot="{ id }" :label="t('credentials.expiry')">
          <select
            :id="id"
            class="ak-select"
            :value="expires === null ? 'null' : String(expires)"
            @change="expires = selectedDays(($event.target as HTMLSelectElement).value)"
          >
            <option
              v-for="option in expiryOptions"
              :key="option.value"
              :value="option.value"
            >
              {{ option.label }}
            </option>
          </select>
        </FormField>

        <CidrWhitelistInput
          v-model="cidrWhitelist"
          :label="t('credentials.cidrWhitelist')"
          :description="t('credentials.cidrWhitelistHint')"
        />

        <div class="modal-actions">
          <Button variant="ghost" type="button" @click="closeCreate">
            {{ t("common.cancel") }}
          </Button>
          <Button
            variant="primary"
            type="submit"
            :loading="submitting"
            :disabled="!!nameError"
          >
            <template #icon-left><Check :size="16" aria-hidden="true" /></template>
            {{ t("common.create") }}
          </Button>
        </div>
      </form>

      <div v-else class="created-key">
        <p class="ak-muted">{{ t("credentials.revealOnceMessage") }}</p>
        <FormField :label="t('credentials.apiKeyKey')">
          <CopyText :value="created.key" :label="t('credentials.apiKeyKey')" />
        </FormField>
        <FormField :label="t('credentials.apiKeySecret')">
          <RevealOnce :value="created.secret" />
        </FormField>
        <div class="modal-actions">
          <Button primary @click="closeCreate">{{ t("common.done") }}</Button>
        </div>
      </div>
    </Modal>

    <!-- Edit modal -->
    <Modal
      :open="editOpen"
      :title="t('credentials.editName')"
      size="lg"
      @close="editOpen = false"
    >
      <form class="credential-form" @submit.prevent="saveEdit">
        <FormField v-slot="{ id }" :label="t('credentials.name')" :error="editNameError">
          <input :id="id" v-model="editName" class="ak-input" type="text" />
        </FormField>

        <FormField v-slot="{ id }" :label="t('credentials.expiry')">
          <select
            :id="id"
            class="ak-select"
            :value="editExpires === null ? 'null' : String(editExpires)"
            @change="editExpires = selectedDays(($event.target as HTMLSelectElement).value)"
          >
            <option
              v-for="option in expiryOptions"
              :key="option.value"
              :value="option.value"
            >
              {{ option.label }}
            </option>
          </select>
        </FormField>

        <CidrWhitelistInput
          v-model="editCidr"
          :label="t('credentials.cidrWhitelist')"
          :description="t('credentials.cidrWhitelistHint')"
        />

        <div class="modal-actions">
          <Button variant="ghost" type="button" @click="editOpen = false">
            {{ t("common.cancel") }}
          </Button>
          <Button
            variant="primary"
            type="submit"
            :disabled="!!editNameError"
          >
            <template #icon-left><Check :size="16" aria-hidden="true" /></template>
            {{ t("common.save") }}
          </Button>
        </div>
      </form>
    </Modal>

    <!-- Delete confirm -->
    <ConfirmModal
      :open="!!deleteTarget"
      :title="t('common.delete')"
      :message="
        t('credentials.deleteApiKeyConfirm', {
          name: deleteTarget?.name || deleteTarget?.key?.slice(0, 8) || '',
        })
      "
      danger
      :loading="deleting"
      :confirm-label="t('common.delete')"
      :cancel-label="t('common.cancel')"
      @confirm="doDelete"
      @close="deleteTarget = null"
    />
  </Panel>
</template>

<style scoped>
.credentials-loading {
  color: var(--muted);
  font-size: 0.875rem;
}

.credentials-section {
  min-width: 0;
}

.created-key {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.credentials-table-wrap {
  overflow-x: auto;
  max-width: 100%;
}

/*
 * Keep the columns readable instead of squeezing them: with seven columns the
 * name / expiry / CRID cells collapsed to a few characters per line at
 * 768px. The wrapper scrolls, which is the shape the layout contract asks for.
 */
.credentials-table-wrap :deep(table.ak-table) {
  min-width: 900px;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.credential-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
