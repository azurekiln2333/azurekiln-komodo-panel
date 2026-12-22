<script setup lang="ts">
/**
 * Signing keys of the signed-in user (or, with `userId`, of a service
 * user: the admin's view over `ListSigningKeysForServiceUser` /
 * `CreateSigningKeyForServiceUser`).
 *
 * A signing key is an Ed25519 key pair: clients (`km`, the Rust and
 * TypeScript clients) sign every request with the private key and the
 * ML-DSA-65 key derived from it, which are never sent — Core keeps only
 * the public key. Creating a key either lets Core make the pair (its
 * private key is then shown once), lets the browser make it, or
 * registers a public key the user brings, optionally already enrolled
 * with its post-quantum fingerprint (`<public key>.<fingerprint>`).
 */
import { computed, ref } from "vue";
import {
  Check,
  KeyRound,
  Pencil,
  Plus,
  Trash2,
} from "@/ui/ak-icons";
import {
  Button,
  CidrWhitelistInput,
  ConfirmModal,
  CopyButton,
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
import { API_KEY_EXPIRY_DAYS, expiresAt, type ExpiryDays } from "@/lib/expiry";
import { keyNameError, publicKeyExcerpt } from "@/lib/key-name";
import { Types, generateSigningKey } from "@/api/komodo-client";
import PostQuantumStatus from "./PostQuantumStatus.vue";

const { t } = useI18n();

const props = defineProps<{
  /** For service user signing keys: the user id it belongs to. */
  userId?: string;
}>();

/** A row of the table: the public key is its id. */
interface SigningKeyRow extends Types.SigningKey {
  id: string;
}

const keysQuery = useRead(
  props.userId ? "ListSigningKeysForServiceUser" : "ListSigningKeys",
  props.userId ? { user: props.userId } : {},
);

const rows = computed<SigningKeyRow[]>(() =>
  (keysQuery.data.value ?? []).map((key: Types.SigningKey) => ({
    ...key,
    id: key.public_key,
  })),
);

const invalidate = useInvalidate();
function refresh() {
  invalidate(
    props.userId ? ["ListSigningKeysForServiceUser"] : ["ListSigningKeys"],
  );
}

const { mutateAsync: updateKey } = useWrite("UpdateSigningKey", {
  onSuccess: refresh,
});
const { mutateAsync: serviceCreate } = useWrite(
  "CreateSigningKeyForServiceUser",
  { onSuccess: refresh },
);
const { mutateAsync: serviceDelete } = useWrite(
  "DeleteSigningKeyForServiceUser",
  { onSuccess: refresh },
);

const nameError = computed(() => {
  const err = keyNameError(name.value);
  if (!err) return "";
  return /name/i.test(err) ? t("credentials.nameInvalid") : err;
});

function messageOf(e: unknown): string {
  const detail = (e as Partial<RequestError> | undefined)?.result?.error;
  return detail || t("credentials.updateError");
}

// ── create ─────────────────────────────────────────────────────────

const createOpen = ref(false);
const name = ref("");
const expires = ref<ExpiryDays>(90);
const cidrWhitelist = ref<string[]>([]);
const publicKey = ref("");
const enrolled = ref(true);
const pairError = ref("");
const submitting = ref(false);
const created = ref<Types.CreateSigningKeyResponse>();
/** The private key the browser made, when Core was given the public key. */
const browserPrivateKey = ref<string>();

const heldOpen = computed(() => !!created.value);

/** A pasted public key is used as it is; a new pair is made otherwise. */
const newPair = computed(() => !publicKey.value.trim());

/** Shape check of a pasted public key (`spki` b64 / PEM, `.<fingerprint>`). */
const publicKeyError = computed(() => {
  const value = publicKey.value.trim();
  if (!value) return "";
  const [key, fingerprint] = value.split(".");
  const looksPem = key.startsWith("-----BEGIN PUBLIC KEY-----");
  const looksB64 = /^[A-Za-z0-9+/=]{40,}$/.test(key);
  if (!looksPem && !looksB64) return t("credentials.publicKeyInvalid");
  if (fingerprint !== undefined && !/^[A-Za-z0-9_-]{8,}$/.test(fingerprint)) {
    return t("credentials.publicKeyInvalid");
  }
  return "";
});

function openCreate() {
  name.value = "";
  expires.value = 90;
  cidrWhitelist.value = [];
  publicKey.value = "";
  enrolled.value = true;
  pairError.value = "";
  created.value = undefined;
  browserPrivateKey.value = undefined;
  createOpen.value = true;
}

function closeCreate() {
  createOpen.value = false;
  created.value = undefined;
  browserPrivateKey.value = undefined;
  publicKey.value = "";
  pairError.value = "";
}

/**
 * A new key pair: the private key as base64 pkcs8 der (the form Core
 * returns it in), the public key as base64 spki der.
 */
async function newSigningKeyRequest(): Promise<{
  public_key: string;
  private_key?: string;
}> {
  const pasted = publicKey.value.trim();
  if (pasted) return { public_key: pasted };
  // Core makes the pair and stores it enrolled: the private key is
  // returned once, and the ML-DSA-65 fingerprint is kept with it.
  if (enrolled.value) return { public_key: "" };
  // The browser makes the pair, and Core gets the public key alone (for
  // a client which can only sign with the Ed25519 key).
  const pair = await generateSigningKey();
  return { public_key: pair.publicKey, private_key: pair.privateKey };
}

async function createKey() {
  if (publicKeyError.value || nameError.value || submitting.value) return;
  submitting.value = true;
  pairError.value = "";
  try {
    let request: { public_key: string; private_key?: string };
    try {
      request = await newSigningKeyRequest();
    } catch (e) {
      pairError.value =
        (e as { message?: string }).message ||
        t("credentials.postQuantumBrowserError");
      return;
    }
    const data = {
      name: name.value,
      expires: expiresAt(expires.value),
      cidr_whitelist: cidrWhitelist.value,
      public_key: request.public_key,
    };
    const res = (props.userId
      ? await serviceCreate({ user_id: props.userId, ...data })
      : await authManage("CreateSigningKey", data)) as Types.CreateSigningKeyResponse;
    browserPrivateKey.value = request.private_key;
    created.value = res;
    refresh();
  } catch (e) {
    toast(messageOf(e), "error");
  } finally {
    submitting.value = false;
  }
}

/** The private key Core made, or the one the browser made. */
const privateKey = computed(
  () => created.value?.private_key || browserPrivateKey.value || "",
);

/** The environment a Komodo client reads, for the key just made. */
const clientSnippet = computed(() =>
  [
    `KOMODO_ADDRESS="${location.origin}"`,
    privateKey.value
      ? `KOMODO_SIGNING_KEY="${privateKey.value}"`
      : `KOMODO_SIGNING_KEY="file:/path/to/komodo.key"`,
  ].join("\n"),
);

// ── edit ───────────────────────────────────────────────────────────

const editOpen = ref(false);
const editingKey = ref<SigningKeyRow | null>(null);
const editName = ref("");
const editExpires = ref<ExpiryDays>(90);
const editCidr = ref<string[]>([]);

const editNameError = computed(() => {
  const err = keyNameError(editName.value);
  if (!err) return "";
  return /name/i.test(err) ? t("credentials.nameInvalid") : err;
});

function openEdit(row: SigningKeyRow) {
  editingKey.value = row;
  editName.value = row.name;
  editExpires.value = daysUntil(row.expires);
  editCidr.value = [...(row.cidr_whitelist ?? [])];
  editOpen.value = true;
}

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
    await updateKey({
      public_key: row.public_key,
      name: editName.value,
      cidr_whitelist: editCidr.value,
    });
    toast(t("common.saved"), "success");
    editOpen.value = false;
  } catch (e) {
    toast(messageOf(e), "error");
  }
}

// ── toggle / delete ────────────────────────────────────────────────

const toggling = ref<string | null>(null);

async function toggleEnabled(row: SigningKeyRow) {
  toggling.value = row.public_key;
  try {
    await updateKey({ public_key: row.public_key, enabled: !row.enabled });
    refresh();
  } catch (e) {
    toast(messageOf(e), "error");
  } finally {
    toggling.value = null;
  }
}

const deleteTarget = ref<SigningKeyRow | null>(null);
const deleting = ref(false);

async function doDelete() {
  const row = deleteTarget.value;
  if (!row || deleting.value) return;
  deleting.value = true;
  try {
    if (props.userId) {
      await serviceDelete({ public_key: row.public_key });
    } else {
      await authManage("DeleteSigningKey", { public_key: row.public_key });
    }
    toast(t("credentials.signingKeyDeleted"), "success");
    refresh();
  } catch (e) {
    toast(messageOf(e), "error");
  } finally {
    deleting.value = false;
    deleteTarget.value = null;
  }
}

// ── table ──────────────────────────────────────────────────────────

const columns = computed<DataTableColumn[]>(() => [
  { key: "public_key", label: t("credentials.publicKey") },
  { key: "name", label: t("credentials.name") },
  { key: "enabled", label: t("common.enabled") },
  { key: "post_quantum", label: t("credentials.postQuantum") },
  { key: "expires", label: t("credentials.expires") },
  { key: "cidr", label: t("credentials.cidrWhitelist") },
  { key: "created", label: t("credentials.created") },
  { key: "actions", label: t("common.actions") },
]);

const tableRows = computed(
  () => rows.value as unknown as Record<string, unknown>[],
);

function rowOf(row: Record<string, unknown>): SigningKeyRow {
  return row as unknown as SigningKeyRow;
}

function formatExpiry(ts: number | undefined): string {
  if (!ts) return t("credentials.never");
  const formatted = new Date(ts).toLocaleDateString();
  return ts < Date.now()
    ? `${formatted} (${t("credentials.expired")})`
    : formatted;
}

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

/** Whether the browser can make an Ed25519 pair (WebCrypto + secure ctx). */
const canUseBrowserPair = computed(() => {
  try {
    return !!globalThis.crypto?.subtle && window.isSecureContext;
  } catch {
    return false;
  }
});
</script>

<template>
  <Panel
    class="credentials-section"
    :title="t('credentials.signingKeys')"
    :description="t('credentials.signingKeysDescription')"
  >
    <template #actions>
      <Button variant="primary" @click="openCreate">
            <template #icon-left><Plus :size="16" aria-hidden="true" /></template>
        {{ t("credentials.newSigningKey") }}
      </Button>
    </template>

    <p v-if="keysQuery.isPending.value" class="credentials-loading">
      {{ t("common.loading") }}
    </p>

    <div v-else-if="rows.length" class="credentials-table-wrap">
      <DataTable :rows="tableRows" :columns="columns" row-key="public_key">
        <template #cell-public_key="{ row }">
          <span class="public-key-cell">
            <CopyText
              :value="String(row.public_key ?? '')"
              :label="t('credentials.publicKey')"
            />
            <CopyButton
              :content="String(row.public_key ?? '')"
              :label="t('credentials.copyPublicKey')"
              size="sm"
              variant="ghost"
            />
          </span>
          <span class="ak-small ak-muted">{{ publicKeyExcerpt(String(row.public_key ?? '')) }}</span>
        </template>
        <template #cell-name="{ row }">{{ row.name || "—" }}</template>
        <template #cell-enabled="{ row }">
          <Switch
            :model-value="!!row.enabled"
            :disabled="toggling === row.public_key"
            :aria-label="t('credentials.enabledTooltip')"
            @update:model-value="toggleEnabled(rowOf(row))"
          />
        </template>
        <template #cell-post_quantum="{ row }">
          <PostQuantumStatus :fingerprint="String(row.post_quantum ?? '')" />
        </template>
        <template #cell-expires="{ row }">{{ formatExpiry(rowOf(row).expires) }}</template>
        <template #cell-cidr="{ row }">
          {{ rowOf(row).cidr_whitelist?.length ? rowOf(row).cidr_whitelist?.join(", ") : t("credentials.cidrEmpty") }}
        </template>
        <template #cell-created="{ row }">
          {{ rowOf(row).created_at ? new Date(rowOf(row).created_at).toLocaleString() : "—" }}
        </template>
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
      :description="t('credentials.signingKeysDescription')"
    >
          <template #icon><KeyRound :size="24" aria-hidden="true" /></template>
        </EmptyState>

    <!-- Create modal -->
    <Modal
      :open="createOpen"
      :title="
        created
          ? t('credentials.signingKeyCreated')
          : props.userId
            ? t('credentials.createSigningKeyForServiceUser')
            : t('credentials.createSigningKey')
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
          :description="t('credentials.cidrWhitelistSigningHint')"
        />

        <FormField
          v-slot="{ id }"
          :label="t('credentials.publicKeyLabel')"
          :description="t('credentials.publicKeyHint')"
          :error="publicKeyError"
        >
          <textarea
            :id="id"
            v-model="publicKey"
            class="ak-textarea is-mono"
            rows="3"
            :placeholder="t('credentials.publicKeyPlaceholder')"
            :aria-invalid="!!publicKeyError"
            @input="pairError = ''"
          ></textarea>
        </FormField>

        <p class="field-hint ak-mono">{{ t("credentials.publicKeyFileHint") }}</p>

        <div v-if="newPair" class="enroll-row">
          <Switch v-model="enrolled" :label="t('credentials.postQuantumSwitch')" />
          <p class="field-hint">{{ t("credentials.postQuantumSwitchHint") }}</p>
          <p v-if="!canUseBrowserPair" class="ak-alert is-warning">
            {{ t("credentials.postQuantumBrowserError") }}
          </p>
          <p v-if="pairError" class="ak-alert is-danger" role="alert">{{ pairError }}</p>
        </div>

        <div class="modal-actions">
          <Button variant="ghost" type="button" @click="closeCreate">
            {{ t("common.cancel") }}
          </Button>
          <Button
            variant="primary"
            type="submit"
            :loading="submitting"
            :disabled="!!nameError || !!publicKeyError"
          >
            <template #icon-left><Check :size="16" aria-hidden="true" /></template>
            {{ t("common.create") }}
          </Button>
        </div>
      </form>

      <div v-else class="created-key">
        <p class="ak-muted">
          {{ privateKey ? t('credentials.privateKeyOnlyOnce') : t('credentials.publicKeyStored') }}
        </p>
        <FormField v-if="privateKey" :label="t('credentials.privateKey')">
          <RevealOnce :value="privateKey" />
        </FormField>
        <div class="snippet-block">
          <div class="snippet-head">
            <span>{{ t("credentials.clientSnippet") }}</span>
            <CopyButton
              :content="clientSnippet"
              :label="t('credentials.clientSnippet')"
              size="sm"
            />
          </div>
          <pre class="snippet ak-mono">{{ clientSnippet }}</pre>
        </div>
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
          :description="t('credentials.cidrWhitelistSigningHint')"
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
        t('credentials.deleteSigningKeyConfirm', {
          name:
            deleteTarget?.name ||
            publicKeyExcerpt(deleteTarget?.public_key ?? ''),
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

.credentials-table-wrap {
  overflow-x: auto;
  max-width: 100%;
}

/*
 * Keep the columns readable instead of squeezing them: with eight columns the
 * public key cell collapsed to a single character per line at 768px. The
 * wrapper scrolls, which is the shape the layout contract asks for.
 */
.credentials-table-wrap :deep(table.ak-table) {
  min-width: 1040px;
}

/* The key column carries a fixed-width copy row, so it must not be the
 * column the browser shrinks to fit the other seven. */
.credentials-table-wrap :deep(.ak-table td:first-child) {
  min-width: 320px;
}

.public-key-cell {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  /* A floor as well as a ceiling: inside a squeezed table column the key
     used to wrap one character per line. The wrapper scrolls instead. */
  min-width: 280px;
  max-width: min(340px, 100%);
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

.enroll-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-hint {
  margin: 0;
  color: var(--faint);
  font-size: 0.78rem;
  line-height: 1.55;
}

.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.created-key {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.snippet-block {
  border: 1px solid var(--border);
  border-radius: 10px;
  overflow: hidden;
  min-width: 0;
  max-width: 100%;
}

.snippet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 10px;
  background: var(--panel-2);
  font-size: 0.78rem;
  color: var(--muted);
}

.snippet {
  margin: 0;
  padding: 10px;
  overflow-x: auto;
  font-size: 0.78rem;
  line-height: 1.6;
  background: var(--panel);
}

.textarea.ak-mono,
.snippet.ak-mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
</style>
