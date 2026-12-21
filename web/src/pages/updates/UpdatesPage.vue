<script setup lang="ts">
/**
 * Global updates page (`/updates`).
 *
 * The filter set mirrors Komodo's: a resource type (plus its id when one is
 * chosen), an operation, a status and the no-op toggle. Every filter lives in
 * the URL so the view is a shareable link and the back button keeps working;
 * changing a filter resets to the first page so a stale page can't come back
 * empty.
 */
import { computed, watch } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { useRead, useSetTitle } from "@/lib/hooks";
import { DataTable, ListPagination, PageFrame, SearchPicker, Switch } from "@/ui";
import { useRoute, useRouter } from "vue-router";
import UpdateStatusBadge from "@/components/updates/UpdateStatusBadge.vue";
import ResourceIcon from "@/components/common/ResourceIcon.vue";
import {
  NOT_NO_OP_QUERY,
  RESOURCE_TARGETS,
  fmtDateWithMinutes,
  fmtUpperCamelcase,
  fmtVersion,
  operationsOf,
  resourceTypeParam,
  usableResourcePath,
  versionIsNone,
} from "@/components/permissions/utils";

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
useSetTitle("updates.title");

const STATUSES: Types.UpdateStatus[] = [
  Types.UpdateStatus.Queued,
  Types.UpdateStatus.InProgress,
  Types.UpdateStatus.Complete,
];

const params = computed(
  () => new URLSearchParams(route.query as Record<string, string>),
);
const page = computed(() => Number(route.query.page ?? 0));
const type = computed(() => resourceTypeParam(params.value));
const id = computed(() => (route.query.id as string | undefined) || undefined);
const operation = computed(
  () => (route.query.operation as string | undefined) || undefined,
);
const status = computed(
  () => (route.query.status as string | undefined) || undefined,
);
const hideNoOp = computed(() => route.query.hide_no_op === "true");

const query = computed<Types.ListUpdates["query"]>(() => ({
  "target.type": type.value,
  "target.id": id.value,
  operation: operation.value,
  status: status.value,
  ...(hideNoOp.value ? { no_op: NOT_NO_OP_QUERY.no_op } : {}),
}));

const updates = useRead(
  "ListUpdates",
  () => ({ query: query.value, page: page.value }),
  { placeholderData: "keepPrevious" },
).data;

const rows = computed(() => updates.value?.updates ?? []);

const tableRows = computed(
  () => rows.value as unknown as Record<string, unknown>[],
);

function updateOf(row: Record<string, unknown>): Types.UpdateListItem {
  return row as unknown as Types.UpdateListItem;
}

const typeOptions = computed(() =>
  RESOURCE_TARGETS.map((value) => ({ value, label: value })),
);
const operationOptions = computed(() =>
  operationsOf(type.value).map((value) => ({
    value,
    label: fmtUpperCamelcase(value),
  })),
);
const statusOptions = computed(() =>
  STATUSES.map((value) => ({ value, label: fmtUpperCamelcase(value) })),
);

// Back to the first page whenever a filter changes.
watch([type, id, operation, status, hideNoOp], () => setParam("page", undefined));

function setParam(key: string, value: string | undefined) {
  const next = { ...route.query } as Record<string, string | undefined>;
  if (value === undefined || value === "") delete next[key];
  else next[key] = value;
  if (key === "type") {
    // The operation list and the id both depend on the type.
    delete next.id;
    delete next.operation;
  }
  router.replace({ query: next });
}

function setPage(next: number) {
  setParam("page", next === 0 ? undefined : String(next));
}

function openUpdate(updateId: string) {
  router.push(`/updates/${updateId}`);
}

const columns = computed(() => [
  { key: "operation", label: t("updates.operation") },
  { key: "target", label: t("alerts.resource") },
  { key: "version", label: t("updates.version") },
  { key: "status", label: t("updates.status") },
  { key: "start", label: t("updates.startTime") },
  { key: "operator", label: t("updates.operator") },
]);

function targetLabel(row: Types.UpdateListItem) {
  return row.target.type === "System"
    ? t("updates.operatorSystem")
    : `${row.target.type} · ${row.target.id}`;
}

function targetLabelOf(row: Record<string, unknown>) {
  return targetLabel(updateOf(row));
}

function targetPath(row: Types.UpdateListItem) {
  return `/${usableResourcePath(row.target.type)}/${row.target.id}`;
}

function hasFilters() {
  return Object.keys(route.query).some((key) => key !== "page");
}
</script>

<template>
  <PageFrame :title="t('updates.title')" :subtitle="t('updates.description')">
    <div class="updates-page">
      <div class="updates-filters">
        <SearchPicker
          :options="typeOptions"
          :model-value="type ?? ''"
          :placeholder="t('alerts.resource')"
          clearable
          @update:model-value="(value: string) => setParam('type', value)"
        />
        <SearchPicker
          v-if="type && id"
          :options="[{ value: id, label: id }]"
          :model-value="id"
          :placeholder="t('common.id')"
          clearable
          @update:model-value="(value: string) => setParam('id', value)"
        />
        <SearchPicker
          :options="operationOptions"
          :model-value="operation ?? ''"
          :placeholder="t('updates.selectOperation')"
          clearable
          @update:model-value="(value: string) => setParam('operation', value)"
        />
        <SearchPicker
          :options="statusOptions"
          :model-value="status ?? ''"
          :placeholder="t('updates.status')"
          clearable
          @update:model-value="(value: string) => setParam('status', value)"
        />

        <label class="updates-switch">
          <Switch
            :model-value="hideNoOp"
            @update:model-value="
              (value: boolean) =>
                setParam('hide_no_op', value ? 'true' : undefined)
            "
          />
          <span>{{ t("updates.hideNoOp") }}</span>
        </label>

        <button
          v-if="hasFilters()"
          type="button"
          class="ak-btn is-sm is-ghost"
          @click="router.replace({ query: {} })"
        >
          {{ t("common.reset") }}
        </button>

        <ListPagination
          class="updates-pagination ak-pager-nav"
          :page="page"
          :has-next-page="!!updates?.next_page"
          @update:page="setPage"
        />
      </div>

      <DataTable
        :rows="tableRows"
        :columns="columns"
        :empty-title="t('updates.noUpdates')"
        row-key="id"
        @row-click="(row: Record<string, unknown>) => openUpdate(updateOf(row).id)"
      >
        <template #cell-operation="{ row }">
          <span class="updates-op">{{ fmtUpperCamelcase(updateOf(row).operation) }}</span>
        </template>
        <template #cell-target="{ row }">
          <RouterLink
            v-if="updateOf(row).target.type !== 'System'"
            class="updates-target"
            :to="targetPath(updateOf(row))"
            @click.stop
          >
            <ResourceIcon :type="updateOf(row).target.type" :size="14" />
            <span>{{ targetLabelOf(row) }}</span>
          </RouterLink>
          <span v-else class="ak-muted">{{ targetLabelOf(row) }}</span>
        </template>
        <template #cell-version="{ row }">
          <span v-if="updateOf(row).version && !versionIsNone(updateOf(row).version)" class="ak-badge">
            {{ fmtVersion(updateOf(row).version) }}
          </span>
          <span v-else class="ak-muted">—</span>
        </template>
        <template #cell-status="{ row }">
          <UpdateStatusBadge
            :status="updateOf(row).status"
            :success="updateOf(row).success"
            :no-op="updateOf(row).no_op"
          />
        </template>
        <template #cell-start="{ row }">
          {{ fmtDateWithMinutes(new Date(updateOf(row).start_ts)) }}
        </template>
        <template #cell-operator="{ row }">
          <RouterLink class="updates-target" :to="`/users/${updateOf(row).operator}`" @click.stop>
            {{ updateOf(row).username || updateOf(row).operator }}
          </RouterLink>
        </template>
      </DataTable>
    </div>
  </PageFrame>
</template>

<style scoped>
.updates-page { display: grid; gap: 12px; }
.updates-filters {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.updates-filters :deep(.picker) { width: 190px; }
.updates-pagination { margin-left: auto; }
.updates-switch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-2);
}
.updates-op { font-weight: 600; }
.updates-target {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--accent-text);
  text-decoration: none;
}
.updates-target:hover { text-decoration: underline; }
</style>
