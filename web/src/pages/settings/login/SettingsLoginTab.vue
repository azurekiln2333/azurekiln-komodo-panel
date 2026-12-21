<script setup lang="ts">
/**
 * Settings → Login tab (super admins).
 *
 * How users and workloads log in:
 *  - the external login providers (OIDC / GitHub / Google / stored),
 *    with the ones coming from the Core config listed read-only
 *  - the trusted issuers backing workload identity
 *  - the record of the logins themselves
 *
 * Providers and issuers are managed over the auth api's *manage*
 * requests, so Core may answer `403 Reauthentication required`; the
 * write hooks hand that to `ReauthModal`.
 */
import { computed } from "vue";
import { KeyRound, Plus, ShieldCheck } from "@/ui/ak-icons";
import { Button, DataTable, EmptyState, Panel, Pill, SectionCard, type DataTableColumn } from "@/ui";
import { useI18n } from "@/i18n";
import { authClient } from "@/lib/auth-state";
import { useSetTitle, useUser } from "@/lib/hooks";
import { useQuery } from "@/lib/query";
import LoginRecordsTable from "@/components/common/LoginRecordsTable.vue";
import { asRow, asRows } from "@/components/permissions/utils";

const { t } = useI18n();
useSetTitle(computed(() => t("settings.tab.login")));

const user = useUser();
const superAdmin = computed(
  () => !!user.data.value?.super_admin || !!user.data.value?.admin,
);

// ── login providers (auth api, admin only) ─────────────────────────

const providersQuery = useQuery<unknown>({
  queryKey: ["ListExternalLoginProviders"],
  queryFn: () => authClient().manage("ListExternalLoginProviders", {}),
  enabled: () => superAdmin.value,
});

interface ProviderRow {
  id: string;
  name: string;
  kind: string;
  slug: string;
  readOnly: boolean;
  registrationDisabled: boolean;
  tokenExchange: boolean;
  redirectUri: string;
}

const providers = computed<ProviderRow[]>(() => {
  const list =
    (providersQuery.data.value as
      | Array<{
          provider: {
            id: string;
            name: string;
            slug?: string;
            registration_disabled?: boolean;
            token_exchange?: { enabled?: boolean };
            config: { kind: string };
          };
          read_only: boolean;
          redirect_uri: string;
        }>
      | undefined) ?? [];
  return list.map((item) => ({
    id: item.provider.id,
    name: item.provider.name,
    kind: item.provider.config.kind,
    slug: item.provider.slug ?? item.provider.id,
    readOnly: item.read_only,
    registrationDisabled: !!item.provider.registration_disabled,
    tokenExchange: !!item.provider.token_exchange?.enabled,
    redirectUri: item.redirect_uri,
  }));
});

const providerColumns: DataTableColumn[] = [
  { key: "name", label: t("settings.login.providerName") },
  { key: "kind", label: t("settings.login.kind") },
  { key: "slug", label: t("settings.login.providerSlug") },
  { key: "registration", label: t("settings.login.registrationDisabled") },
  { key: "exchange", label: t("settings.login.tokenExchange") },
  { key: "source", label: t("settings.login.source") },
  { key: "actions", label: t("common.actions") },
];

const providerRows = computed(() => asRows(providers.value));

/** Open a provider's page (create and edit share the same form). */
function openProvider(id: string) {
  location.assign(`/settings/login-providers/${encodeURIComponent(id)}`);
}

function createProvider() {
  location.assign("/settings/login-providers/new");
}

// ── trusted issuers (auth api, admin only) ─────────────────────────

const issuersQuery = useQuery<unknown>({
  queryKey: ["ListTrustedIssuers"],
  queryFn: () => authClient().manage("ListTrustedIssuers", {}),
  enabled: () => superAdmin.value,
});

interface IssuerRow {
  id: string;
  name: string;
  issuer: string;
  readOnly: boolean;
  enabled: boolean;
  rules: number;
}

const issuers = computed<IssuerRow[]>(() => {
  const list =
    (issuersQuery.data.value as
      | Array<{
          issuer: {
            id: string;
            name: string;
            issuer: string;
            enabled?: boolean;
            rules?: unknown[];
          };
          read_only: boolean;
        }>
      | undefined) ?? [];
  return list.map((item) => ({
    id: item.issuer.id,
    name: item.issuer.name,
    issuer: item.issuer.issuer,
    readOnly: item.read_only,
    enabled: item.issuer.enabled !== false,
    rules: item.issuer.rules?.length ?? 0,
  }));
});

const issuerColumns: DataTableColumn[] = [
  { key: "name", label: t("settings.login.issuerName") },
  { key: "issuer", label: t("settings.login.issuerUrl") },
  { key: "rules", label: t("settings.login.rules") },
  { key: "source", label: t("settings.login.source") },
  { key: "actions", label: t("common.actions") },
];

const issuerRows = computed(() => asRows(issuers.value));

function openIssuer(id: string) {
  location.assign(`/settings/trusted-issuers/${encodeURIComponent(id)}`);
}

function createIssuer() {
  location.assign("/settings/trusted-issuers/new");
}

function providerOf(row: Record<string, unknown>): ProviderRow {
  return asRow<ProviderRow>(row);
}
function issuerOf(row: Record<string, unknown>): IssuerRow {
  return asRow<IssuerRow>(row);
}
</script>

<template>
  <div class="settings-login">
    <template v-if="superAdmin">
      <!-- Login providers -->
      <SectionCard
        :title="t('settings.login.providers')"
        :description="t('settings.login.providersDescription')"
      >
        <template #actions>
          <Button variant="primary" @click="createProvider">
            <template #icon-left><Plus :size="16" aria-hidden="true" /></template>
            {{ t("settings.login.createProvider") }}
          </Button>
        </template>

        <div v-if="providers.length" class="table-wrap">
          <DataTable
            :rows="providerRows"
            :columns="providerColumns"
            row-key="id"
            clickable
            @row-click="(row: Record<string, unknown>) => openProvider(providerOf(row).id)"
          >
            <template #cell-name="{ row }">
              <span class="cell-name">{{ row.name }}</span>
              <span class="ak-small ak-muted">{{ providerOf(row).kind }}</span>
            </template>

            <template #cell-kind="{ row }">{{ row.kind }}</template>
            <template #cell-slug="{ row }">{{ row.slug }}</template>
            <template #cell-registration="{ row }">
              {{ row.registrationDisabled ? t("common.yes") : t("common.no") }}
            </template>
            <template #cell-exchange="{ row }">
              {{ row.tokenExchange ? t("common.yes") : t("common.no") }}
            </template>

            <template #cell-source="{ row }">
              <Pill :tone="providerOf(row).readOnly ? 'default' : 'ok'" small>
                {{
                  providerOf(row).readOnly
                    ? t("settings.login.readOnly")
                    : t("settings.login.stored")
                }}
              </Pill>
            </template>

            <template #cell-actions="{ row }">
              <Button
                variant="secondary"
                size="sm"
                :disabled="providerOf(row).readOnly"
                @click.stop="openProvider(providerOf(row).id)"
              >
                {{ providerOf(row).readOnly ? t("settings.login.readOnly") : t("common.edit") }}
              </Button>
            </template>
          </DataTable>
        </div>

        <EmptyState
          v-else
          :title="t('settings.login.providersEmpty')"
          :description="t('settings.login.providersDescription')"
        >
          <template #icon><KeyRound :size="24" aria-hidden="true" /></template>
        </EmptyState>
      </SectionCard>

      <!-- Trusted issuers -->
      <SectionCard
        :title="t('settings.login.issuers')"
        :description="t('settings.login.tokenReviewUnsupported')"
      >
        <template #actions>
          <Button variant="primary" @click="createIssuer">
            <template #icon-left><Plus :size="16" aria-hidden="true" /></template>
            {{ t("settings.login.createIssuer") }}
          </Button>
        </template>

        <div v-if="issuers.length" class="table-wrap">
          <DataTable
            :rows="issuerRows"
            :columns="issuerColumns"
            row-key="id"
            clickable
            @row-click="(row: Record<string, unknown>) => openIssuer(issuerOf(row).id)"
          >
            <template #cell-name="{ row }">
              <span class="cell-name">{{ row.name }}</span>
            </template>

            <template #cell-issuer="{ row }">{{ row.issuer }}</template>
            <template #cell-rules="{ row }">{{ issuerOf(row).rules }}</template>

            <template #cell-source="{ row }">
              <Pill :tone="issuerOf(row).readOnly ? 'default' : 'ok'" small>
                {{
                  issuerOf(row).readOnly
                    ? t("settings.login.readOnly")
                    : t("settings.login.stored")
                }}
              </Pill>
            </template>

            <template #cell-actions="{ row }">
              <Button
                variant="secondary"
                size="sm"
                :disabled="issuerOf(row).readOnly"
                @click.stop="openIssuer(issuerOf(row).id)"
              >
                {{ issuerOf(row).readOnly ? t("settings.login.readOnly") : t("common.edit") }}
              </Button>
            </template>
          </DataTable>
        </div>

        <EmptyState
          v-else
          :title="t('settings.login.issuersEmpty')"
          :description="t('settings.login.tokenReviewUnsupported')"
        >
          <template #icon><ShieldCheck :size="24" aria-hidden="true" /></template>
        </EmptyState>
      </SectionCard>
    </template>

    <!-- Non super admins only see the note -->
    <Panel v-else :title="t('settings.login.providers')">
      <p class="settings-note">{{ t("settings.login.superAdminOnly") }}</p>
    </Panel>

    <!-- Global login records -->
    <LoginRecordsTable :title="t('settings.login.recordsTitle')" />
  </div>
</template>

<style scoped>
.settings-login {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.table-wrap {
  overflow-x: auto;
}

.cell-name {
  font-weight: 600;
}

.settings-note {
  margin: 0;
  color: var(--muted);
  font-size: 0.875rem;
  line-height: 1.6;
}
</style>
