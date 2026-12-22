<script setup lang="ts">
/**
 * One external login provider: `/settings/login-providers/:id`
 * (super admin only).
 *
 * The id `new` creates a provider; any other id edits or deletes the
 * stored one. Providers coming from the Core config are listed on the
 * Settings → Login tab and are read-only, so they never open here.
 *
 * The form covers every field of `ExternalLoginProvider` for the three
 * kinds — OIDC (`OidcConfig`), GitHub / Google (`NamedOauthConfig`) —
 * plus slug, registration toggle and token exchange (RFC 8693).
 */
import { computed, onMounted, ref } from "vue";
import {
  ArrowLeft,
  Check,
  KeyRound,
  ShieldCheck,
  Trash2,
  TriangleAlert,
} from "@/ui/ak-icons";
import {
  Button,
  ConfirmModal,
  CopyText,
  EmptyState,
  FormField,
  PageFrame,
  Panel,
  Switch,
} from "@/ui";
import { useI18n } from "@/i18n";
import { useSetTitle, useUser } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { authClient, type RequestError } from "@/lib/auth-state";
import LoginRecordsTable from "@/components/common/LoginRecordsTable.vue";

const { t } = useI18n();

const props = defineProps<{
  /** The provider id, `new` to create one, or the slug in the route. */
  id: string;
}>();

const user = useUser();
const superAdmin = computed(
  () => !!user.data.value?.super_admin || !!user.data.value?.admin,
);

/** `new` (or `create`) opens a blank form. */
const isNew = computed(() => !props.id || props.id === "new" || props.id === "create");

useSetTitle(
  computed(() =>
    isNew.value
      ? t("settings.login.createProvider")
      : t("settings.login.editProvider"),
  ),
);

// ── the provider being edited ──────────────────────────────────────

interface ProviderForm {
  id: string;
  name: string;
  slug: string;
  kind: "Oidc" | "Github" | "Google";
  readOnly: boolean;
  redirectUri: string;
  registrationDisabled: boolean;
  tokenExchangeEnabled: boolean;
  tokenExchangeAudiences: string[];
  tokenExchangeMaxAge: string;
  // OIDC
  provider: string;
  redirectHost: string;
  clientId: string;
  clientSecret: string;
  clearClientSecret: boolean;
  useFullEmail: boolean;
  additionalAudiences: string[];
  additionalScopes: string[];
  autoRedirect: boolean;
  groupsClaim: string;
  allowedGroups: string[];
  adminGroups: string[];
  // NamedOauth (github / google)
  oauthClientId: string;
  oauthClientSecret: string;
  enabled: boolean;
}

function blankForm(): ProviderForm {
  return {
    id: "",
    name: "",
    slug: "",
    kind: "Oidc",
    readOnly: false,
    redirectUri: "",
    registrationDisabled: false,
    tokenExchangeEnabled: false,
    tokenExchangeAudiences: [],
    tokenExchangeMaxAge: "0",
    provider: "",
    redirectHost: "",
    clientId: "",
    clientSecret: "",
    clearClientSecret: false,
    useFullEmail: false,
    additionalAudiences: [],
    additionalScopes: [],
    autoRedirect: false,
    groupsClaim: "",
    allowedGroups: [],
    adminGroups: [],
    oauthClientId: "",
    oauthClientSecret: "",
    enabled: true,
  };
}

const form = ref<ProviderForm>(blankForm());
const loading = ref(false);
const busy = ref(false);
const deleting = ref(false);
const error = ref("");
const deleteOpen = ref(false);
const loaded = ref(false);

/** `redirect_uri` is computed by Core and shown once loaded. */
const redirectUri = computed(() =>
  form.value.readOnly ? form.value.redirectUri : form.value.redirectUri,
);

function fillFromProvider(item: {
  provider: {
    id: string;
    name: string;
    slug?: string;
    registration_disabled?: boolean;
    token_exchange?: {
      enabled?: boolean;
      audiences?: string[];
      max_token_age_secs?: number;
    };
    config:
      | { kind: "Oidc"; params: Record<string, unknown> }
      | { kind: "Github"; params: Record<string, unknown> }
      | { kind: "Google"; params: Record<string, unknown> };
  };
  read_only: boolean;
  redirect_uri: string;
}) {
  const p = item.provider;
  const next = blankForm();
  next.id = p.id;
  next.name = p.name;
  next.slug = p.slug ?? "";
  next.kind = p.config.kind;
  next.readOnly = item.read_only;
  next.redirectUri = item.redirect_uri;
  next.registrationDisabled = !!p.registration_disabled;
  next.tokenExchangeEnabled = !!p.token_exchange?.enabled;
  next.tokenExchangeAudiences = [...(p.token_exchange?.audiences ?? [])];
  next.tokenExchangeMaxAge = String(p.token_exchange?.max_token_age_secs ?? 0);

  if (p.config.kind === "Oidc") {
    const c = p.config.params as Record<string, unknown>;
    next.provider = String(c.provider ?? "");
    next.redirectHost = String(c.redirect_host ?? "");
    next.clientId = String(c.client_id ?? "");
    next.clientSecret = "";
    next.useFullEmail = !!c.use_full_email;
    next.additionalAudiences = [...((c.additional_audiences as string[]) ?? [])];
    next.additionalScopes = [...((c.additional_scopes as string[]) ?? [])];
    next.autoRedirect = !!c.auto_redirect;
    next.groupsClaim = String(c.groups_claim ?? "");
    next.allowedGroups = [...((c.allowed_groups as string[]) ?? [])];
    next.adminGroups = [...((c.admin_groups as string[]) ?? [])];
  } else {
    const c = p.config.params as Record<string, unknown>;
    next.oauthClientId = String(c.client_id ?? "");
    next.oauthClientSecret = "";
    next.enabled = c.enabled !== false;
  }
  form.value = next;
}

/** Load the provider list and pick this route's provider. */
async function load() {
  if (isNew.value) {
    loaded.value = true;
    return;
  }
  loading.value = true;
  error.value = "";
  try {
    const providers = await authClient().manage("ListExternalLoginProviders", {});
    const list = providers as Array<Parameters<typeof fillFromProvider>[0]>;
    const match = list.find((item) => item.provider.id === props.id);
    if (!match) {
      error.value = t("errors.notFound");
      return;
    }
    fillFromProvider(match);
    loaded.value = true;
  } catch (e) {
    error.value = messageOf(e);
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  if (superAdmin.value) void load();
});

// ── validation ─────────────────────────────────────────────────────

const nameError = computed(() => {
  if (!form.value.name.trim()) return t("common.required");
  return "";
});

const kindError = computed(() => {
  if (form.value.kind === "Oidc") {
    if (!isNew.value && !form.value.provider.trim()) return t("common.required");
  } else if (!form.value.oauthClientId.trim()) {
    return t("common.required");
  }
  return "";
});

const canSubmit = computed(() => !nameError.value && !kindError.value && !busy.value);

// ── payload ────────────────────────────────────────────────────────

function configPayload() {
  if (form.value.kind === "Oidc") {
    const params: Record<string, unknown> = {
      enabled: true,
      provider: form.value.provider.trim(),
      redirect_host: form.value.redirectHost.trim() || undefined,
      client_id: form.value.clientId.trim() || undefined,
      use_full_email: form.value.useFullEmail,
      additional_audiences: form.value.additionalAudiences,
      additional_scopes: form.value.additionalScopes,
      auto_redirect: form.value.autoRedirect,
      groups_claim: form.value.groupsClaim.trim() || undefined,
      allowed_groups: form.value.allowedGroups,
      admin_groups: form.value.adminGroups,
    };
    // An empty secret keeps the stored one on update.
    if (form.value.clientSecret.trim()) params.client_secret = form.value.clientSecret.trim();
    return { kind: "Oidc" as const, params };
  }
  const params: Record<string, unknown> = {
    enabled: form.value.enabled,
    client_id: form.value.oauthClientId.trim(),
  };
  if (form.value.oauthClientSecret.trim()) params.client_secret = form.value.oauthClientSecret.trim();
  return { kind: form.value.kind, params };
}

function tokenExchangePayload() {
  if (!form.value.tokenExchangeEnabled) return { enabled: false };
  return {
    enabled: true,
    audiences: form.value.tokenExchangeAudiences,
    max_token_age_secs: Number(form.value.tokenExchangeMaxAge) || 0,
  };
}

async function submit() {
  if (!canSubmit.value) return;
  busy.value = true;
  error.value = "";
  const provider = {
    name: form.value.name.trim(),
    slug: form.value.slug.trim() || undefined,
    registration_disabled: form.value.registrationDisabled,
    token_exchange: tokenExchangePayload(),
    config: configPayload(),
  };
  try {
    if (isNew.value) {
      const res = await authClient().manage("CreateExternalLoginProvider", provider);
      const created = res as { provider: { id: string } };
      toast(t("common.saved"), "success");
      location.replace(`/settings/login-providers/${encodeURIComponent(created.provider.id)}`);
      return;
    }
    await authClient().manage("UpdateExternalLoginProvider", {
      id: form.value.id,
      ...provider,
      clear_client_secret: form.value.clearClientSecret || undefined,
    });
    toast(t("common.saved"), "success");
    await load();
  } catch (e) {
    error.value = messageOf(e);
  } finally {
    busy.value = false;
  }
}

async function doDelete() {
  if (deleting.value || isNew.value) return;
  deleting.value = true;
  try {
    await authClient().manage("DeleteExternalLoginProvider", { id: form.value.id });
    toast(t("common.deleted"), "success");
    location.replace("/settings");
  } catch (e) {
    deleting.value = false;
    deleteOpen.value = false;
    error.value = messageOf(e);
  }
}

function back() {
  location.assign("/settings");
}

function messageOf(e: unknown): string {
  const status = (e as Partial<RequestError> | undefined)?.status;
  if (status === 401) return t("auth.errorInvalidCredentials");
  if (status === 429) return t("auth.errorRateLimited");
  return (e as Partial<RequestError> | undefined)?.result?.error || t("errors.failedToSave");
}
</script>

<template>
  <PageFrame>
    <div v-if="!superAdmin">
      <EmptyState :title="t('permissions.noPermission')" >
          <template #icon><ShieldCheck :size="24" aria-hidden="true" /></template>
        </EmptyState>
    </div>

    <template v-else>
      <header class="provider-head">
        <Button variant="ghost" @click="back">
            <template #icon-left><ArrowLeft :size="16" aria-hidden="true" /></template>
          {{ t("common.back") }}
        </Button>
        <div class="provider-title">
          <span class="provider-kicker">{{ t("settings.tab.login") }}</span>
          <h1>
            {{
              isNew
                ? t("settings.login.createProvider")
                : form.name || t("settings.login.editProvider")
            }}
          </h1>
        </div>
      </header>

      <p v-if="loading" class="field-hint">{{ t("common.loading") }}</p>
      <p v-else-if="error && !loaded" class="ak-alert is-danger" role="alert">
        {{ error }}
      </p>

      <form v-else class="provider-form" @submit.prevent="submit">
        <p v-if="form.readOnly" class="ak-alert is-warning">
          <TriangleAlert :size="14" />
          {{ t("settings.login.readOnly") }}
        </p>
        <p v-if="error" class="ak-alert is-danger" role="alert">{{ error }}</p>

        <!-- General -->
        <Panel :title="t('settings.login.general')">
          <template #icon><KeyRound :size="16" aria-hidden="true" /></template>
          <div class="form-grid">
            <FormField
              v-slot="{ id }"
              :label="t('settings.login.providerName')"
              required
              :error="nameError"
            >
              <input
                :id="id"
                v-model="form.name"
                class="ak-input"
                type="text"
                :disabled="form.readOnly"
                :placeholder="t('settings.login.providerName')"
              />
            </FormField>

            <FormField
              v-slot="{ id }"
              :label="t('settings.login.providerSlug')"
              :description="t('settings.login.providerSlug') + ' — /auth/external/{slug}/login'"
            >
              <input
                :id="id"
                v-model="form.slug"
                class="ak-input is-mono"
                type="text"
                :disabled="form.readOnly"
                :placeholder="form.kind.toLowerCase()"
              />
            </FormField>

            <FormField v-slot="{ id }" :label="t('settings.login.providerKind')" required :error="kindError">
              <select
                :id="id"
                v-model="form.kind"
                class="ak-select"
                :disabled="form.readOnly || !isNew"
              >
                <option value="Oidc">OIDC</option>
                <option value="Github">GitHub</option>
                <option value="Google">Google</option>
              </select>
            </FormField>
          </div>

          <div v-if="redirectUri" class="redirect-box">
            <span class="field-hint">{{ t("settings.login.redirectUri") }}</span>
            <CopyText :value="redirectUri" :label="t('settings.login.redirectUri')" mono />
            <p class="field-hint">{{ t("settings.login.redirectUriHint") }}</p>
          </div>

          <div class="switch-row">
            <div>
              <span class="switch-label">{{ t("settings.login.registrationDisabled") }}</span>
              <p class="field-hint">{{ t("settings.login.registrationDisabledHint") }}</p>
            </div>
            <Switch
              v-model="form.registrationDisabled"
              :disabled="form.readOnly"
              :aria-label="t('settings.login.registrationDisabled')"
            />
          </div>
        </Panel>

        <!-- OIDC settings -->
        <Panel v-if="form.kind === 'Oidc'" :title="t('auth.providerOidc')">
          <template #icon><ShieldCheck :size="16" aria-hidden="true" /></template>
          <div class="form-grid">
            <FormField v-slot="{ id }" :label="t('settings.login.oidcProvider')" required>
              <input
                :id="id"
                v-model="form.provider"
                class="ak-input is-mono"
                type="url"
                :disabled="form.readOnly"
                placeholder="https://accounts.example.internal/application/o/appname"
              />
            </FormField>

            <FormField
              v-slot="{ id }"
              :label="t('settings.login.redirectHost')"
              :description="t('settings.login.redirectHost') + ' — https://accounts.example.external'"
            >
              <input
                :id="id"
                v-model="form.redirectHost"
                class="ak-input is-mono"
                type="text"
                :disabled="form.readOnly"
              />
            </FormField>

            <FormField v-slot="{ id }" :label="t('settings.login.clientId')" required>
              <input
                :id="id"
                v-model="form.clientId"
                class="ak-input is-mono"
                type="text"
                :disabled="form.readOnly"
              />
            </FormField>

            <FormField
              v-slot="{ id }"
              :label="t('settings.login.clientSecret')"
              :description="t('settings.login.clientSecretKeep')"
            >
              <input
                :id="id"
                v-model="form.clientSecret"
                class="ak-input is-mono"
                type="password"
                autocomplete="new-password"
                :disabled="form.readOnly"
              />
            </FormField>
          </div>

          <div class="switch-row">
            <div>
              <span class="switch-label">{{ t("settings.login.useFullEmail") }}</span>
              <p class="field-hint">{{ t("settings.login.useFullEmailHint") }}</p>
            </div>
            <Switch
              v-model="form.useFullEmail"
              :disabled="form.readOnly"
              :aria-label="t('settings.login.useFullEmail')"
            />
          </div>

          <div class="switch-row">
            <div>
              <span class="switch-label">{{ t("settings.login.autoRedirect") }}</span>
              <p class="field-hint">{{ t("auth.errorAutoRedirect") }}</p>
            </div>
            <Switch
              v-model="form.autoRedirect"
              :disabled="form.readOnly"
              :aria-label="t('settings.login.autoRedirect')"
            />
          </div>

          <div class="switch-row">
            <div>
              <span class="switch-label">{{ t("settings.login.clientSecretClear") }}</span>
            </div>
            <Switch
              v-model="form.clearClientSecret"
              :disabled="form.readOnly || isNew"
              :aria-label="t('settings.login.clientSecretClear')"
            />
          </div>

          <ListField
            v-model="form.additionalScopes"
            :label="t('settings.login.scopes')"
            :placeholder="t('settings.login.scopePlaceholder')"
            :disabled="form.readOnly"
          />

          <ListField
            v-model="form.additionalAudiences"
            :label="t('settings.login.additionalAudiences')"
            placeholder="audience"
            :disabled="form.readOnly"
          />

          <FormField
            v-slot="{ id }"
            :label="t('settings.login.groupsClaim')"
            :description="t('settings.login.groupsClaimHint')"
          >
            <input
              :id="id"
              v-model="form.groupsClaim"
              class="ak-input is-mono"
              type="text"
              :disabled="form.readOnly"
              placeholder="groups"
            />
          </FormField>

          <ListField
            v-model="form.allowedGroups"
            :label="t('settings.login.allowedGroups')"
            :placeholder="t('settings.login.groupPlaceholder')"
            :description="t('settings.login.allowedGroupsHint')"
            :disabled="form.readOnly"
          />

          <ListField
            v-model="form.adminGroups"
            :label="t('settings.login.adminGroups')"
            :placeholder="t('settings.login.groupPlaceholder')"
            :description="t('settings.login.adminGroupsHint')"
            :disabled="form.readOnly"
          />
        </Panel>

        <!-- GitHub / Google settings -->
        <Panel v-else :title="t(`auth.provider${form.kind}`)">
          <template #icon><KeyRound :size="16" aria-hidden="true" /></template>
          <div class="form-grid">
            <FormField v-slot="{ id }" :label="t('settings.login.clientId')" required>
              <input
                :id="id"
                v-model="form.oauthClientId"
                class="ak-input is-mono"
                type="text"
                :disabled="form.readOnly"
              />
            </FormField>

            <FormField
              v-slot="{ id }"
              :label="t('settings.login.clientSecret')"
              :description="t('settings.login.clientSecretKeep')"
            >
              <input
                :id="id"
                v-model="form.oauthClientSecret"
                class="ak-input is-mono"
                type="password"
                autocomplete="new-password"
                :disabled="form.readOnly"
              />
            </FormField>
          </div>
        </Panel>

        <!-- Token exchange -->
        <Panel :title="t('settings.login.tokenExchange')">
          <p class="ak-alert is-warning">
            <TriangleAlert :size="14" />
            {{ t("settings.login.tokenExchangeWarn") }}
          </p>

          <div class="switch-row">
            <div>
              <span class="switch-label">{{ t("settings.login.tokenExchangeEnabled") }}</span>
              <p class="field-hint">{{ t("settings.login.tokenExchangeHint") }}</p>
            </div>
            <Switch
              v-model="form.tokenExchangeEnabled"
              :disabled="form.readOnly"
              :aria-label="t('settings.login.tokenExchangeEnabled')"
            />
          </div>

          <template v-if="form.tokenExchangeEnabled">
            <ListField
              v-model="form.tokenExchangeAudiences"
              :label="t('settings.login.tokenExchangeAudiences')"
              placeholder="audience"
              :disabled="form.readOnly"
            />

            <FormField v-slot="{ id }" :label="t('settings.login.tokenExchangeMaxAge')">
              <input
                :id="id"
                v-model="form.tokenExchangeMaxAge"
                class="ak-input"
                type="number"
                min="0"
                :disabled="form.readOnly"
              />
            </FormField>
          </template>
        </Panel>

        <div class="form-actions">
          <Button
            v-if="!isNew"
            variant="danger"
            type="button"
            :disabled="form.readOnly || busy"
            @click="deleteOpen = true"
          >
            <template #icon-left><Trash2 :size="16" aria-hidden="true" /></template>
            {{ t("settings.login.deleteProvider") }}
          </Button>
          <span class="spacer"></span>
          <Button variant="ghost" type="button" @click="back">
            {{ t("common.cancel") }}
          </Button>
          <Button
            variant="primary"
            type="submit"
            :loading="busy"
            :disabled="!canSubmit || form.readOnly"
          >
            <template #icon-left><Check :size="16" aria-hidden="true" /></template>
            {{ t("common.save") }}
          </Button>
        </div>
      </form>

      <LoginRecordsTable
        v-if="!isNew"
        :title="t('settings.login.recordsTitle')"
        :provider-id="form.id"
      />
    </template>

    <ConfirmModal
      :open="deleteOpen"
      :title="t('settings.login.deleteProvider')"
      :message="t('settings.login.deleteProviderConfirm', { name: form.name })"
      danger
      :loading="deleting"
      :confirm-label="t('settings.login.confirmDelete')"
      :cancel-label="t('common.cancel')"
      @confirm="doDelete"
      @close="deleteOpen = false"
    />
  </PageFrame>
</template>

<script lang="ts">
import { defineComponent, h, type PropType } from "vue";

/**
 * A small editable list of strings: one row per value, with an input
 * to add a new one. Used for audiences, scopes and group names.
 */
const ListField = defineComponent({
  name: "ListField",
  props: {
    modelValue: { type: Array as PropType<string[]>, required: true },
    label: { type: String, required: true },
    placeholder: { type: String, default: "" },
    description: { type: String, default: "" },
    disabled: { type: Boolean, default: false },
  },
  emits: ["update:modelValue"],
  setup(props, { emit }) {
    return () => {
      const value = props.modelValue;
      const rows = value.map((item, index) =>
        h("li", { class: "list-field-row", key: `${index}-${item}` }, [
          h("input", {
            class: "ak-input is-mono",
            value: item,
            disabled: props.disabled,
            onInput: (event: Event) => {
              const next = [...value];
              next[index] = (event.target as HTMLInputElement).value;
              emit("update:modelValue", next);
            },
          }),
          h(
            "button",
            {
              type: "button",
              class: "ak-icon-btn is-sm",
              disabled: props.disabled,
              onClick: () => {
                const next = [...value];
                next.splice(index, 1);
                emit("update:modelValue", next);
              },
            },
            "×",
          ),
        ]),
      );
      return h("div", { class: "list-field" }, [
        h("label", { class: "list-field-label" }, props.label),
        h("ul", { class: "list-field-list" }, rows),
        h("div", { class: "list-field-add" }, [
          h("input", {
            class: "ak-input is-mono",
            placeholder: props.placeholder,
            disabled: props.disabled,
            onKeydown: (event: KeyboardEvent) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              const input = event.target as HTMLInputElement;
              const text = input.value.trim();
              if (!text) return;
              emit("update:modelValue", [...value, text]);
              input.value = "";
            },
          }),
          h(
            "button",
            {
              type: "button",
              class: "ak-btn is-sm",
              disabled: props.disabled,
              onClick: () => {
                const add = document.querySelector<HTMLInputElement>(
                  ".list-field-add .ak-input",
                );
                const text = add?.value.trim();
                if (!text) return;
                emit("update:modelValue", [...value, text]);
                if (add) add.value = "";
              },
            },
            "+",
          ),
        ]),
        props.description
          ? h("p", { class: "field-hint" }, props.description)
          : null,
      ]);
    };
  },
});

export default { components: { ListField } };
</script>

<style scoped>
.provider-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 16px;
}

.provider-kicker {
  font-size: 0.72rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--faint);
}

.provider-title h1 {
  margin: 2px 0 0;
  font-size: 1.4rem;
}

.provider-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(260px, 100%), 1fr));
  gap: 14px;
}

.switch-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 0;
  border-top: 1px solid var(--border);
  min-width: 0;
}

.switch-row > div {
  min-width: 0;
  flex: 1 1 auto;
}

.switch-row > :deep(.ak-switch) {
  flex: none;
}

.switch-row:first-of-type {
  margin-top: 6px;
}

.switch-label {
  font-size: 0.875rem;
  font-weight: 600;
}

.redirect-box {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 12px;
  padding: 10px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--panel-2);
}

.form-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.spacer {
  flex: 1;
}

.list-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 12px;
}

.list-field-label {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--text-2);
}

.list-field-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.list-field-row {
  display: flex;
  gap: 6px;
  min-width: 0;
}

.list-field-row .ak-input {
  flex: 1;
  min-width: 0;
}

.list-field-add {
  display: flex;
  gap: 6px;
  min-width: 0;
}

.list-field-add .ak-input {
  flex: 1;
  min-width: 0;
}

.field-hint {
  margin: 0;
  color: var(--faint);
  font-size: 0.78rem;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
</style>
