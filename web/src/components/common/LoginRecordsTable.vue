<script setup lang="ts">
/**
 * Login records (`ListLoginRecords`), the Core login history.
 *
 * One component for the three places Core shows it: the profile page (this
 * user's logins), a User page (that user), and a login provider / trusted
 * issuer page (their logins). The request always goes through the shared read
 * layer, so the session gate, the toast on failure and the websocket
 * invalidation all apply, and Core paginates 100 records per page.
 *
 * Timestamps are rendered in the current UI locale; the table is read-only.
 */
import { computed, ref, watch } from "vue";
import { tf } from "@/lib/i18n-fallback";
import { useRead } from "@/lib/hooks";
import { Types } from "@/api/komodo-client";
import DataTable from "@/ui/DataTable.vue";
import ListPagination from "@/ui/ListPagination.vue";
import type { DataTableColumn } from "@/ui/DataTable.vue";

const props = withDefaults(
  defineProps<{
    /** Restrict to one user id or username. */
    user?: string;
    /** Restrict to one login provider id. */
    providerId?: string;
    /** Restrict to one trusted issuer id. */
    issuerId?: string;
    title?: string;
    emptyText?: string;
    loading?: boolean;
    page?: number;
    pageSize?: number;
    refetchInterval?: number | false;
  }>(),
  {
    pageSize: 30,
    refetchInterval: 30_000,
  },
);

const emit = defineEmits<{ (e: "update:page", page: number): void }>();

const internalPage = ref(props.page ?? 0);
watch(
  () => props.page,
  (page) => {
    if (page !== undefined) internalPage.value = page;
  },
);

const page = computed(() => internalPage.value);

const records = useRead(
  "ListLoginRecords",
  () => ({
    ...(props.user ? { user: props.user } : {}),
    ...(props.providerId ? { provider_id: props.providerId } : {}),
    ...(props.issuerId ? { issuer_id: props.issuerId } : {}),
    page: page.value,
  }),
  { refetchInterval: props.refetchInterval, placeholderData: "keepPrevious" },
);

const rows = computed<Types.LoginRecord[]>(() => records.data.value?.records ?? []);
const nextPage = computed(() => records.data.value?.next_page);

const hasNextPage = computed(() => nextPage.value !== undefined);

function changePage(next: number) {
  internalPage.value = next;
  emit("update:page", next);
}

const columns = computed<DataTableColumn[]>(() => [
  { key: "username", label: tf("loginRecords.user", "User") },
  { key: "kind", label: tf("loginRecords.kind", "Method") },
  { key: "second_factor", label: tf("loginRecords.secondFactor", "2FA"), hideOnSmall: true },
  { key: "ip", label: tf("loginRecords.ip", "IP") },
  { key: "ts", label: tf("loginRecords.time", "Time") },
]);

function kindLabel(record: Types.LoginRecord): string {
  const kind = record.kind;
  switch (kind?.type) {
    case "Local":
      return tf("loginRecords.kindLocal", "Password");
    case "Provider":
      return kind.data?.provider_name || tf("loginRecords.kindProvider", "Provider");
    case "Workload":
      return kind.data?.issuer_name || tf("loginRecords.kindWorkload", "Workload");
    default:
      return "—";
  }
}

function formatTime(ts: Types.I64 | undefined): string {
  if (!ts) return "—";
  const value = typeof ts === "bigint" ? Number(ts) : ts;
  try {
    return new Date(Number(value)).toLocaleString();
  } catch {
    return String(ts);
  }
}
</script>

<template>
  <section class="login-records">
    <header v-if="title" class="login-records-head">
      <h2>{{ title }}</h2>
      <span v-if="rows.length" class="ak-muted ak-small">
        {{ rows.length }}
      </span>
    </header>

    <DataTable
      :columns="columns"
      :rows="(rows as unknown as Record<string, unknown>[])"
      :loading="loading || records.isPending.value"
      :label="title ?? tf('loginRecords.title', 'Login records')"
      :empty-title="emptyText ?? tf('loginRecords.empty', 'No login records.')"
      row-key="(row) => String((row as unknown as Types.LoginRecord)._id?.$oid ?? '')"
    >
      <template #cell-username="{ row }">
        {{ (row as unknown as Types.LoginRecord).username || (row as unknown as Types.LoginRecord).user_id || "—" }}
      </template>

      <template #cell-kind="{ row }">
        <span class="ak-badge is-sm">{{ kindLabel(row as unknown as Types.LoginRecord) }}</span>
      </template>

      <template #cell-second_factor="{ row }">
        <span v-if="(row as unknown as Types.LoginRecord).second_factor" class="ak-badge is-sm">
          {{ (row as unknown as Types.LoginRecord).second_factor }}
        </span>
        <span v-else class="ak-muted">—</span>
      </template>

      <template #cell-ip="{ row }">
        <span class="ak-mono ak-small">{{ (row as unknown as Types.LoginRecord).ip || "—" }}</span>
      </template>

      <template #cell-ts="{ row }">
        <span class="ak-mono ak-small">
          {{ formatTime((row as unknown as Types.LoginRecord).ts) }}
        </span>
      </template>
    </DataTable>

    <ListPagination
      v-if="hasNextPage || page > 0"
      :page="page"
      :page-size="pageSize"
      :has-next-page="hasNextPage"
      @update:page="changePage"
    />
  </section>
</template>

<style scoped>
.login-records {
  display: grid;
  gap: 10px;
  min-width: 0;
}

.login-records-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.login-records-head h2 {
  margin: 0;
  font-size: 1rem;
}
</style>
