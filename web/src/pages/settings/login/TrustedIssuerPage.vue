<script setup lang="ts">
/**
 * One trusted issuer (workload identity): `/settings/trusted-issuers/:id`
 * (super admin only).
 *
 * Issuers are managed over the auth api's *manage* requests. Komodo does
 * NOT offer the TokenReview key source (`refuse_token_review` on Core),
 * so the key source is limited to:
 *
 *   Discovery  — `{issuer}/.well-known/openid-configuration`
 *   JwksUri    — fetch the JWKS from a url
 *   Static     — a fixed JWKS JSON document
 *
 * plus audiences, max token age and the rules (claim conditions mapped
 * to user groups + admin + token TTL). Rules keep their user by id.
 */
import { computed, onMounted, ref } from "vue";
import {
  ArrowLeft,
  Check,
  Plus,
  ShieldCheck,
  Trash2,
  TriangleAlert,
} from "@/ui/ak-icons";
import {
  Button,
  ConfirmModal,
  EmptyState,
  FormField,
  PageFrame,
  Panel,
  Switch,
} from "@/ui";
import { useI18n } from "@/i18n";
import { useRead, useSetTitle, useUser } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { authClient, type RequestError } from "@/lib/auth-state";
import LoginRecordsTable from "@/components/common/LoginRecordsTable.vue";

const { t } = useI18n();

const props = defineProps<{
  /** The issuer id, `new` to create one, or the id in the route. */
  id: string;
}>();

const user = useUser();
const superAdmin = computed(
  () => !!user.data.value?.super_admin || !!user.data.value?.admin,
);

const isNew = computed(() => !props.id || props.id === "new" || props.id === "create");

useSetTitle(
  computed(() =>
    isNew.value
      ? t("settings.login.createIssuer")
      : t("settings.login.editIssuer"),
  ),
);

// ── the issuer being edited ────────────────────────────────────────

type KeySource = "Discovery" | "JwksUri" | "Static";

interface RuleForm {
  /** Existing rules keep their id (their user); new ones get "" */
  id: string;
  name: string;
  enabled: boolean;
  claims: Array<{ claim: string; pattern: string }>;
  groups: string[];
  admin: boolean;
  tokenTtlSecs: string;
}

interface IssuerForm {
  id: string;
  name: string;
  issuer: string;
  enabled: boolean;
  readOnly: boolean;
  keySource: KeySource;
  jwksUri: string;
  staticJwks: string;
  audiences: string[];
  maxTokenAgeSecs: string;
  rules: RuleForm[];
}

function blankRule(): RuleForm {
  return {
    id: "",
    name: "",
    enabled: true,
    claims: [{ claim: "", pattern: "" }],
    groups: [],
    admin: false,
    tokenTtlSecs: "0",
  };
}

function blankForm(): IssuerForm {
  return {
    id: "",
    name: "",
    issuer: "",
    enabled: true,
    readOnly: false,
    keySource: "Discovery",
    jwksUri: "",
    staticJwks: "",
    audiences: ["komodo"],
    maxTokenAgeSecs: "0",
    rules: [],
  };
}

const form = ref<IssuerForm>(blankForm());
const loading = ref(false);
const busy = ref(false);
const deleting = ref(false);
const error = ref("");
const deleteOpen = ref(false);
const loaded = ref(false);

/** User groups the rules can grant (`ListUserGroups`). */
const groupsQuery = useRead("ListUserGroups", {});
const groupOptions = computed<string[]>(() => {
  const list = groupsQuery.data.value as Array<{ name: string }> | undefined;
  return (list ?? []).map((group) => group.name);
});

function fillFromIssuer(item: {
  issuer: {
    id: string;
    name: string;
    issuer: string;
    enabled?: boolean;
    keys?:
      | { source: "Discovery"; params: Record<string, unknown> }
      | { source: "JwksUri"; params: string }
      | { source: "Static"; params: string }
      | { source: "TokenReview"; params: unknown };
    audiences?: string[];
    max_token_age_secs?: number;
    rules?: Array<{
      id?: string;
      name: string;
      enabled?: boolean;
      claims?: Array<{ claim: string; pattern: string }>;
      groups?: string[];
      admin?: boolean;
      token_ttl_secs?: number;
    }>;
  };
  read_only: boolean;
}) {
  const src = item.issuer;
  const next = blankForm();
  next.id = src.id;
  next.name = src.name;
  next.issuer = src.issuer;
  next.enabled = src.enabled !== false;
  next.readOnly = item.read_only;
  next.audiences = [...(src.audiences ?? [])];
  next.maxTokenAgeSecs = String(src.max_token_age_secs ?? 0);
  // TokenReview is refused by Core: map anything else onto the source.
  const keys = src.keys;
  if (keys?.source === "JwksUri") {
    next.keySource = "JwksUri";
    next.jwksUri = keys.params;
  } else if (keys?.source === "Static") {
    next.keySource = "Static";
    next.staticJwks = keys.params;
  } else {
    next.keySource = "Discovery";
  }
  next.rules = (src.rules ?? []).map((rule) => ({
    id: rule.id ?? "",
    name: rule.name,
    enabled: rule.enabled !== false,
    claims: (rule.claims ?? []).map((c) => ({
      claim: c.claim,
      pattern: c.pattern,
    })),
    groups: [...(rule.groups ?? [])],
    admin: !!rule.admin,
    tokenTtlSecs: String(rule.token_ttl_secs ?? 0),
  }));
  if (!next.rules.length) next.rules = [];
  form.value = next;
}

async function load() {
  if (isNew.value) {
    loaded.value = true;
    return;
  }
  loading.value = true;
  error.value = "";
  try {
    const issuers = await authClient().manage("ListTrustedIssuers", {});
    const list = issuers as Array<Parameters<typeof fillFromIssuer>[0]>;
    const match = list.find((item) => item.issuer.id === props.id);
    if (!match) {
      error.value = t("errors.notFound");
      return;
    }
    fillFromIssuer(match);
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

const nameError = computed(() =>
  form.value.name.trim() ? "" : t("common.required"),
);
const issuerError = computed(() =>
  form.value.issuer.trim() ? "" : t("common.required"),
);
const keysError = computed(() => {
  if (form.value.keySource === "JwksUri" && !form.value.jwksUri.trim()) {
    return t("common.required");
  }
  if (form.value.keySource === "Static" && !form.value.staticJwks.trim()) {
    return t("common.required");
  }
  return "";
});
const audiencesError = computed(() =>
  form.value.audiences.length ? "" : t("common.required"),
);

const canSubmit = computed(
  () =>
    !nameError.value &&
    !issuerError.value &&
    !keysError.value &&
    !audiencesError.value &&
    !busy.value,
);

// ── payload ────────────────────────────────────────────────────────

function keysPayload() {
  if (form.value.keySource === "JwksUri") {
    return { source: "JwksUri" as const, params: form.value.jwksUri.trim() };
  }
  if (form.value.keySource === "Static") {
    return { source: "Static" as const, params: form.value.staticJwks.trim() };
  }
  return { source: "Discovery" as const, params: {} };
}

function rulesPayload() {
  return form.value.rules.map((rule) => ({
    // Empty id = a new rule; existing rules keep their id (their user).
    id: rule.id || undefined,
    name: rule.name.trim() || t("settings.login.newRule"),
    enabled: rule.enabled,
    claims: rule.claims
      .filter((c) => c.claim.trim() && c.pattern.trim())
      .map((c) => ({ claim: c.claim.trim(), pattern: c.pattern.trim() })),
    groups: rule.groups,
    admin: rule.admin,
    token_ttl_secs: Number(rule.tokenTtlSecs) || 0,
  }));
}

async function submit() {
  if (!canSubmit.value) return;
  busy.value = true;
  error.value = "";
  const payload = {
    name: form.value.name.trim(),
    enabled: form.value.enabled,
    issuer: form.value.issuer.trim(),
    keys: keysPayload(),
    audiences: form.value.audiences,
    max_token_age_secs: Number(form.value.maxTokenAgeSecs) || 0,
    rules: rulesPayload(),
  };
  try {
    if (isNew.value) {
      const res = await authClient().manage("CreateTrustedIssuer", payload);
      const created = res as { issuer: { id: string } };
      toast(t("common.saved"), "success");
      location.replace(`/settings/trusted-issuers/${encodeURIComponent(created.issuer.id)}`);
      return;
    }
    await authClient().manage("UpdateTrustedIssuer", {
      id: form.value.id,
      ...payload,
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
    await authClient().manage("DeleteTrustedIssuer", { id: form.value.id });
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

function addRule() {
  form.value.rules.push(blankRule());
}

function removeRule(index: number) {
  form.value.rules.splice(index, 1);
}

function addClaim(rule: RuleForm) {
  rule.claims.push({ claim: "", pattern: "" });
}

function removeClaim(rule: RuleForm, index: number) {
  rule.claims.splice(index, 1);
  if (!rule.claims.length) rule.claims.push({ claim: "", pattern: "" });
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
      <header class="issuer-head">
        <Button variant="ghost" @click="back">
            <template #icon-left><ArrowLeft :size="16" aria-hidden="true" /></template>
          {{ t("common.back") }}
        </Button>
        <div class="issuer-title">
          <span class="issuer-kicker">{{ t("settings.tab.login") }}</span>
          <h1>
            {{
              isNew
                ? t("settings.login.createIssuer")
                : form.name || t("settings.login.editIssuer")
            }}
          </h1>
        </div>
      </header>

      <p v-if="loading" class="field-hint">{{ t("common.loading") }}</p>
      <p v-else-if="error && !loaded" class="ak-alert is-danger" role="alert">
        {{ error }}
      </p>

      <form v-else class="issuer-form" @submit.prevent="submit">
        <p v-if="form.readOnly" class="ak-alert is-warning">
          <TriangleAlert :size="14" />
          {{ t("settings.login.readOnly") }}
        </p>
        <p v-if="error" class="ak-alert is-danger" role="alert">{{ error }}</p>

        <!-- General -->
        <Panel :title="t('settings.login.general')">
          <template #icon><ShieldCheck :size="16" aria-hidden="true" /></template>
          <div class="form-grid">
            <FormField v-slot="{ id }" :label="t('settings.login.issuerName')" required :error="nameError">
              <input
                :id="id"
                v-model="form.name"
                class="ak-input"
                type="text"
                :disabled="form.readOnly"
                :placeholder="t('settings.login.issuerName')"
              />
            </FormField>

            <FormField
              v-slot="{ id }"
              :label="t('settings.login.issuerUrl')"
              :description="t('settings.login.issuerUrlHint')"
              required
              :error="issuerError"
            >
              <input
                :id="id"
                v-model="form.issuer"
                class="ak-input is-mono"
                type="url"
                :disabled="form.readOnly"
                placeholder="https://token.actions.githubusercontent.com"
              />
            </FormField>
          </div>

          <div class="switch-row">
            <div>
              <span class="switch-label">{{ t("common.enabled") }}</span>
            </div>
            <Switch
              v-model="form.enabled"
              :disabled="form.readOnly"
              :aria-label="t('common.enabled')"
            />
          </div>
        </Panel>

        <!-- Keys source: Discovery / JwksUri / Static ONLY -->
        <Panel :title="t('settings.login.keysSource')">
          <template #icon><ShieldCheck :size="16" aria-hidden="true" /></template>
          <p class="ak-alert is-warning">
            <TriangleAlert :size="14" />
            {{ t("settings.login.tokenReviewUnsupported") }}
          </p>

          <FormField v-slot="{ id }" :label="t('settings.login.keysSource')" required :error="keysError">
            <select :id="id" v-model="form.keySource" class="ak-select" :disabled="form.readOnly">
              <option value="Discovery">{{ t("settings.login.keysSourceDiscovery") }}</option>
              <option value="JwksUri">{{ t("settings.login.keysSourceJwksUri") }}</option>
              <option value="Static">{{ t("settings.login.keysSourceStatic") }}</option>
            </select>
          </FormField>

          <FormField
            v-if="form.keySource === 'JwksUri'"
            v-slot="{ id }"
            :label="t('settings.login.jwksUri')"
            :description="t('settings.login.jwksUriHint')"
            required
          >
            <input
              :id="id"
              v-model="form.jwksUri"
              class="ak-input is-mono"
              type="url"
              :disabled="form.readOnly"
              placeholder="https://issuer/jwks"
            />
          </FormField>

          <FormField
            v-if="form.keySource === 'Static'"
            v-slot="{ id }"
            :label="t('settings.login.staticJwks')"
            :description="t('settings.login.staticJwksHint')"
            required
          >
            <textarea
              :id="id"
              v-model="form.staticJwks"
              class="ak-textarea is-mono"
              rows="6"
              :disabled="form.readOnly"
              placeholder='{"keys":[]}'
            ></textarea>
          </FormField>
        </Panel>

        <!-- Token aging -->
        <Panel :title="t('settings.login.tokenAging')">
          <ListField
            v-model="form.audiences"
            :label="t('settings.login.audiences')"
            :placeholder="t('settings.login.audiencePlaceholder')"
            :description="t('settings.login.audiencesHint')"
            :error="audiencesError"
            :disabled="form.readOnly"
          />

          <FormField
            v-slot="{ id }"
            :label="t('settings.login.maxTokenAge')"
            :description="t('settings.login.maxTokenAgeHint')"
          >
            <input
              :id="id"
              v-model="form.maxTokenAgeSecs"
              class="ak-input"
              type="number"
              min="0"
              :disabled="form.readOnly"
            />
          </FormField>
        </Panel>

        <!-- Rules -->
        <Panel :title="t('settings.login.rules')">
          <template #icon><ShieldCheck :size="16" aria-hidden="true" /></template>
          <p class="field-hint">{{ t("settings.login.ruleHint") }}</p>

          <div class="rules">
            <article v-for="(rule, index) in form.rules" :key="rule.id || `new-${index}`" class="rule-card">
              <header class="rule-head">
                <span class="rule-name">{{ rule.name || t("settings.login.newRule") }}</span>
                <div class="rule-head-actions">
                  <Switch
                    v-model="rule.enabled"
                    :disabled="form.readOnly"
                    :aria-label="t('settings.login.ruleEnabled')"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    :disabled="form.readOnly"
                    :aria-label="t('common.remove')"
                    :title="t('common.remove')"
                    @click="removeRule(index)"
                  >
                    <Trash2 :size="14" />
                  </Button>
                </div>
              </header>

              <div class="form-grid">
                <FormField v-slot="{ id }" :label="t('settings.login.ruleName')">
                  <input
                    :id="id"
                    v-model="rule.name"
                    class="ak-input"
                    type="text"
                    :disabled="form.readOnly"
                    :placeholder="t('settings.login.ruleName')"
                  />
                </FormField>

                <FormField v-slot="{ id }" :label="t('settings.login.ruleTtl')" :description="t('settings.login.ruleTtlHint')">
                  <input
                    :id="id"
                    v-model="rule.tokenTtlSecs"
                    class="ak-input"
                    type="number"
                    min="0"
                    :disabled="form.readOnly"
                  />
                </FormField>
              </div>

              <!-- Claims -->
              <div class="claims">
                <span class="claims-label">{{ t("settings.login.ruleClaims") }}</span>
                <div v-for="(claim, cIndex) in rule.claims" :key="cIndex" class="claim-row">
                  <input
                    v-model="claim.claim"
                    class="ak-input is-mono"
                    type="text"
                    :disabled="form.readOnly"
                    :placeholder="t('settings.login.claimPlaceholder')"
                  />
                  <span class="claim-eq">=</span>
                  <input
                    v-model="claim.pattern"
                    class="ak-input is-mono"
                    type="text"
                    :disabled="form.readOnly"
                    :placeholder="t('settings.login.patternPlaceholder')"
                    :title="t('settings.login.rulePatternHint')"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    :aria-label="t('settings.login.removeClaim')"
                    :title="t('settings.login.removeClaim')"
                    :disabled="form.readOnly"
                    @click="removeClaim(rule, cIndex)"
                  >
                    ×
                  </Button>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  :disabled="form.readOnly"
                  @click="addClaim(rule)"
                >
            <template #icon-left><Plus :size="16" aria-hidden="true" /></template>
                  {{ t("settings.login.addClaim") }}
                </Button>
              </div>

              <!-- Groups -->
              <ListField
                v-model="rule.groups"
                :label="t('settings.login.ruleGroups')"
                :placeholder="t('settings.login.groupPlaceholder')"
                :disabled="form.readOnly"
                :suggestions="groupOptions"
              />

              <div class="switch-row">
                <div>
                  <span class="switch-label">{{ t("settings.login.ruleAdmin") }}</span>
                </div>
                <Switch
                  v-model="rule.admin"
                  :disabled="form.readOnly"
                  :aria-label="t('settings.login.ruleAdmin')"
                />
              </div>
            </article>

            <p v-if="!form.rules.length" class="field-hint">
              {{ t("settings.login.rules") }} — {{ t("settings.login.ruleHint") }}
            </p>
          </div>

          <Button
            variant="secondary"
            type="button"
            :disabled="form.readOnly"
            @click="addRule"
          >
            <template #icon-left><Plus :size="16" aria-hidden="true" /></template>
            {{ t("settings.login.addRule") }}
          </Button>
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
            {{ t("settings.login.deleteIssuer") }}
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
        :issuer-id="form.id"
      />
    </template>

    <ConfirmModal
      :open="deleteOpen"
      :title="t('settings.login.deleteIssuer')"
      :message="t('settings.login.deleteIssuerConfirm', { name: form.name })"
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
 * A small editable list of strings with suggestions (one row per value,
 * an input to add another). Used for audiences and app groups.
 */
const ListField = defineComponent({
  name: "ListField",
  props: {
    modelValue: { type: Array as PropType<string[]>, required: true },
    label: { type: String, required: true },
    placeholder: { type: String, default: "" },
    description: { type: String, default: "" },
    error: { type: String, default: "" },
    disabled: { type: Boolean, default: false },
    suggestions: { type: Array as PropType<string[]>, default: () => [] },
  },
  emits: ["update:modelValue"],
  setup(props, { emit }) {
    const draft = { value: "" };
    return () => {
      const value = props.modelValue;
      const add = () => {
        const text = draft.value.trim();
        if (!text) return;
        emit("update:modelValue", [...value, text]);
        draft.value = "";
      };
      return h("div", { class: "list-field" }, [
        h("label", { class: "list-field-label" }, props.label),
        h(
          "ul",
          { class: "list-field-list" },
          value.map((item, index) =>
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
                  class: "ak-btn is-ghost is-sm",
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
          ),
        ),
        h("div", { class: "list-field-add" }, [
          h("input", {
            class: "ak-input is-mono",
            placeholder: props.placeholder,
            disabled: props.disabled,
            list: props.suggestions.length ? `list-${props.label}` : undefined,
            onInput: (event: Event) => {
              draft.value = (event.target as HTMLInputElement).value;
            },
            onKeydown: (event: KeyboardEvent) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              add();
            },
          }),
          h("datalist", { id: `list-${props.label}` }, props.suggestions.map((s) => h("option", { value: s }))),
          h(
            "button",
            {
              type: "button",
              class: "ak-btn is-secondary is-sm",
              disabled: props.disabled,
              onClick: add,
            },
            "+",
          ),
        ]),
        props.error ? h("p", { class: "ak-alert is-danger" }, props.error) : null,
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
.issuer-head {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 16px;
}

.issuer-kicker {
  font-size: 0.72rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--faint);
}

.issuer-title h1 {
  margin: 2px 0 0;
  font-size: 1.4rem;
}

.issuer-form {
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

.rules {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 12px 0;
  min-width: 0;
}

.rule-card {
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 14px;
  background: var(--panel-2);
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.rule-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  min-width: 0;
}

.rule-name {
  font-weight: 600;
  font-size: 0.9rem;
}

.rule-head-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.claims {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.claims-label {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--text-2);
}

.claim-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.claim-row .ak-input {
  flex: 1;
}

.claim-eq {
  color: var(--faint);
  font-size: 0.8rem;
}

.form-actions {
  display: flex;
  align-items: center;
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
}

.list-field-row .ak-input {
  flex: 1;
}

.list-field-add {
  display: flex;
  gap: 6px;
}

.list-field-add .ak-input {
  flex: 1;
}

.field-hint {
  margin: 0;
  color: var(--faint);
  font-size: 0.78rem;
  line-height: 1.55;
}
</style>
