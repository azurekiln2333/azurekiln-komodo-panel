<script setup lang="ts">
import { computed, watch } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { useRead, useSetTitle } from "@/lib/hooks";
import { DataTable, ListPagination, PageFrame, Switch } from "@/ui";
import { useRoute, useRouter } from "vue-router";
import AlertLevelBadge from "@/components/alerts/AlertLevelBadge.vue";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import { alertTypesOf, fmtDateWithMinutes, fmtUpperCamelcase, resourceTypeParam } from "@/components/permissions/utils";

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
useSetTitle("alerts.title");

const RESOURCE_TYPES = [
  "Server",
  "Swarm",
  "Stack",
  "Deployment",
  "Build",
  "Repo",
  "Procedure",
  "Action",
  "Builder",
  "Alerter",
  "ResourceSync",
] as const;

const page = computed(() => Number(route.query.page ?? 0));
const type = computed(() =>
  resourceTypeParam(new URLSearchParams(route.query as Record<string, string>)),
);
const id = computed(() => (route.query.id as string | undefined) ?? undefined);
const alertType = computed(() => (route.query.alertType as string | undefined) ?? undefined);
const onlyOpen = computed(() => route.query.open === "true");

const query = computed<Types.ListAlerts["query"]>(() => ({
  "target.type": type.value,
  "target.id": id.value,
  "data.type": alertType.value,
  resolved: onlyOpen.value ? false : undefined,
}));

const alerts = useRead("ListAlerts", () => ({ query: query.value, page: page.value }), { placeholderData: "keepPrevious" }).data;

const typeValues = computed(() => alertTypesOf(type.value));
const rows = computed(() => alerts.value?.alerts ?? []);

// Back to the first page whenever a filter changes.
watch([type, id, alertType, onlyOpen], () => setParam("page", undefined));

function setParam(key: string, value: string | undefined) {
  const next = { ...route.query } as Record<string, string | undefined>;
  if (value === undefined || value === "") delete next[key];
  else next[key] = value;
  if (key === "type") {
    delete next.id;
    delete next.alertType;
  }
  router.replace({ query: next });
}

function setPage(next: number) {
  setParam("page", next === 0 ? undefined : String(next));
}

function openAlert(alertId: string) {
  router.push(`/alerts/${alertId}`);
}

const columns = computed(() => [
  { key: "resource", label: t("alerts.resource") },
  { key: "status", label: t("alerts.status") },
  { key: "level", label: t("alerts.level") },
  { key: "type", label: t("alerts.alertType") },
  { key: "time", label: t("alerts.time") },
]);

function resourceTargetLabel(row: Types.Alert) {
  return row.target.type === "System" ? t("alerts.system") : row.target.id;
}

const tableRows = computed(
  () => (rows.value ?? []) as unknown as Record<string, unknown>[],
);

function alertOf(row: Record<string, unknown>): Types.Alert {
  return row as unknown as Types.Alert;
}
</script>

<template>
  <PageFrame :title="t('alerts.title')" :subtitle="t('alerts.description')">
    <div class="alerts-page">
      <div class="alerts-filters">
        <select class="ak-select" :value="type ?? ''" @change="(e: Event) => setParam('type', (e.target as HTMLSelectElement).value)">
          <option value="">{{ t("alerts.allResourceTypes") }}</option>
          <option v-for="rt in RESOURCE_TYPES" :key="rt" :value="rt">{{ rt }}</option>
        </select>
        <select
          v-if="type"
          class="ak-select"
          :value="alertType ?? ''"
          @change="(e: Event) => setParam('alertType', (e.target as HTMLSelectElement).value)"
        >
          <option value="">{{ t("alerts.allAlertTypes") }}</option>
          <option v-for="at in typeValues" :key="at" :value="at">{{ fmtUpperCamelcase(at) }}</option>
        </select>
        <label class="inline-switch">
          <Switch :model-value="onlyOpen" @update:model-value="(v: boolean) => setParam('open', v ? 'true' : undefined)" />
          <span>{{ t("alerts.onlyOpen") }}</span>
        </label>
        <button
          v-if="Object.keys(route.query).length"
          type="button"
          class="ak-btn is-sm is-danger"
          @click="router.replace({ query: {} })"
        >
          {{ t("common.reset") }}
        </button>
        <ListPagination
          class="alerts-pagination ak-pager-nav"
          :page="page"
          :has-next-page="!!alerts?.next_page"
          @update:page="setPage"
        />
      </div>

      <DataTable
        :rows="tableRows"
        :columns="columns"
        :empty-title="t('alerts.noAlerts')"
        :row-key="(row: Record<string, unknown>) => alertOf(row)._id?.$oid ?? ''"
        @row-click="(row: Record<string, unknown>) => openAlert(alertOf(row)._id?.$oid ?? '')"
      >
        <template #cell-resource="{ row }">
          <ResourceLink
            v-if="alertOf(row).target.type !== 'System'"
            :type="alertOf(row).target.type"
            :id="alertOf(row).target.id"
            :icon-size="14"
            class="alerts-target"
            @click.stop
          />
          <span v-else class="ak-muted">{{ resourceTargetLabel(alertOf(row)) }}</span>
        </template>
        <template #cell-status="{ row }">
          <span class="ak-badge" :class="row.resolved ? 'is-success' : 'is-danger'">
            {{ row.resolved ? t("alerts.resolved") : t("alerts.open") }}
          </span>
        </template>
        <template #cell-level="{ row }"><AlertLevelBadge :level="alertOf(row).level" /></template>
        <template #cell-type="{ row }">{{ fmtUpperCamelcase(alertOf(row).data.type) }}</template>
        <template #cell-time="{ row }">{{ fmtDateWithMinutes(new Date(alertOf(row).ts)) }}</template>
      </DataTable>
    </div>
  </PageFrame>
</template>

<style scoped>
.alerts-page { display: grid; gap: 12px; min-width: 0; }
.alerts-filters { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; min-width: 0; }
.alerts-pagination { margin-left: auto; }
.alerts-target { min-width: 0; max-width: 100%; }
.inline-switch { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: var(--text-2); }
</style>
