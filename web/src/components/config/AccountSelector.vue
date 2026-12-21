<script setup lang="ts">
/**
 * Provider account picker (the stored credential a resource authenticates with).
 *
 * Accounts are scoped to a provider domain and an account type (git vs
 * docker), so the options depend on what the sibling `ProviderSelector` picked:
 * an empty domain means "no accounts match", which is why the select is
 * disabled until a registry is chosen.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";

const props = withDefaults(
  defineProps<{
    /** "Server" | "Builder" | "None" — which account lists to read. */
    type?: "Server" | "Builder" | "None";
    /** Owning resource id, for the provider-account read. */
    id?: string;
    accountType: "git" | "docker";
    /** Provider domain; no accounts match an empty domain. */
    provider?: string;
    /**
     * Stored account name on the resource. Komodo addresses a provider account
     * by its **username**, not its id, so this is what gets compared and stored.
     */
    selected?: string;
    disabled?: boolean;
    showLabel?: boolean;
    idAttr?: string;
  }>(),
  { type: "None", disabled: false, showLabel: false },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void;
}>();

const { t } = useI18n();

function unwrap<T>(value: unknown): T | undefined {
  return (value && typeof value === "object" && "value" in value
    ? (value as { value: T }).value
    : value) as T | undefined;
}

interface ProviderAccount {
  domain?: string;
  username?: string;
  id?: string;
}

const readType =
  props.accountType === "git"
    ? props.type === "None"
      ? "ListGitAccounts"
      : `ListGitAccounts`
    : props.type === "None"
      ? "ListDockerRegistries"
      : `ListDockerRegistries`;

const params = computed(() =>
  props.type === "None" || !props.id
    ? {}
    : { target: { type: props.type, id: props.id } },
);

const query = useRead(readType as never, params.value as never, {
  enabled: !props.disabled || !!props.provider,
}) as unknown as { data?: unknown };

const accounts = computed<ProviderAccount[]>(() => {
  const rows = unwrap<ProviderAccount[]>(query.data) ?? [];
  return rows.filter((account) => account.domain === props.provider);
});

const value = computed(() => props.selected || "None");

function onChange(event: Event) {
  const next = (event.target as HTMLSelectElement).value;
  emit("update:modelValue", next === "None" ? "" : next);
}
</script>

<template>
  <div class="account-selector">
    <span v-if="showLabel" class="ak-label">{{ t("account.label") }}</span>

    <select
      :id="idAttr"
      class="ak-select account-select"
      :value="value"
      :disabled="disabled || !provider"
      :aria-label="t('account.label')"
      @change="onChange"
    >
      <option value="None">{{ t("account.none") }}</option>
      <option
        v-for="account in accounts"
        :key="account.username ?? account.id"
        :value="account.username ?? account.id"
      >
        {{ account.username ?? account.id }}
      </option>
    </select>

    <p v-if="provider && !accounts.length" class="ak-small ak-muted">
      {{ t("account.noneForProvider") }}
    </p>
  </div>
</template>

<style scoped>
.account-selector {
  display: grid;
  gap: 6px;
  min-width: 0;
}

.account-select {
  max-width: 280px;
}
</style>
