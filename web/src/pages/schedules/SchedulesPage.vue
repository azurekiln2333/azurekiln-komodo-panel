<script setup lang="ts">
/**
 * Schedules page (`/schedules`).
 *
 * Ported from `pages/schedules.tsx`: every scheduled Action / Procedure
 * run, with the target `ResourceLink`, the schedule expression, the
 * formatted next run, and the per-row enabled switch (which writes
 * `schedule_enabled` through `UpdateProcedure` / `UpdateAction`, gated
 * by Write on that target). Search terms, tags, sort and page are all
 * sent to Core (`ListSchedules`), the previous rows kept on screen while
 * the next answer loads so the table never flashes empty.
 */
import { computed, ref, watch } from "vue";
import { CalendarClock } from "@/ui/ak-icons";
import { useI18n } from "@/i18n";
import { useDebouncedTermSearch, useRead, useSetTitle, useTagsFilter } from "@/lib/hooks";
import {
  DataTable,
  ListPagination,
  PageFrame,
  Pill,
  SearchInput,
  type DataTableColumn,
  type DataTableSort,
} from "@/ui";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import ResourceTags from "@/resources/shared/ResourceTags.vue";
import TagsFilter from "@/components/common/TagsFilter.vue";
import ScheduleEnableSwitch from "./ScheduleEnableSwitch.vue";
import { Types } from "@/api/komodo-client";

const { t } = useI18n();
useSetTitle(t("Schedules"));

/** The page size `ListSchedules` pages by. */
const PAGE_SIZE = 50;

const page = ref(0);
const { search, terms } = useDebouncedTermSearch({ onUpdate: () => (page.value = 0) });

/**
 * The shared tag filter is a ref carrying its own helpers, so the template
 * reads `tags` and writes through `setTags`.
 */
const tagsFilter = useTagsFilter();
const tags = computed<string[]>(() => tagsFilter.value);
const setTags = (next: string[]) => tagsFilter.setTags(next);

/** The Core-side sort (`ListSchedules` `sort_by` / `sort_desc`). */
const sort = ref<{ sort_by?: Types.ScheduleSortBy; sort_desc?: boolean }>({});

// Back to page 0 whenever any filter or the sort changes: otherwise the
// query can point past the last page and come back empty.
watch([terms, tags, () => sort.value.sort_by, () => sort.value.sort_desc], () => {
  page.value = 0;
});

const schedulesQuery = useRead(
  "ListSchedules",
  () => ({
    tags: tags.value.length ? tags.value : undefined,
    terms: terms.value,
    page: page.value,
    limit: PAGE_SIZE,
    sort_by: sort.value.sort_by,
    sort_desc: sort.value.sort_desc,
  }),
  {
    refetchInterval: 15_000,
    // Keep the previous rows visible while fetching after a query key
    // change (page / sort / search / filters).
    placeholderData: "keepPrevious",
  },
);

const schedules = computed(() => schedulesQuery.data.value ?? []);

/** Whether a further page may exist (mirrors `ResourcesPage`). */
const hasNextPage = computed(() => schedules.value.length >= PAGE_SIZE);

const columns = computed<DataTableColumn[]>(() => [
  { key: "name", label: t("Target"), sortable: true },
  { key: "schedule", label: t("Schedule"), sortable: true },
  { key: "next_scheduled_run", label: t("Next Run"), sortable: true },
  { key: "enabled", label: t("Enabled"), sortable: true },
  { key: "tags", label: t("Tags"), sortable: false },
]);

function nextRunLabel(schedule: Types.Schedule) {
  return schedule.next_scheduled_run
    ? new Date(Number(schedule.next_scheduled_run)).toLocaleString()
    : t("Not Scheduled");
}

/**
 * A flat row for `DataTable` (which sorts and keys plain records), carrying
 * the original schedule under `raw`.
 */
type ScheduleRow = {
  name: string;
  schedule: string;
  next_scheduled_run: string;
  enabled: boolean;
  raw: Types.Schedule;
};

const tableRows = computed<ScheduleRow[]>(() =>
  schedules.value.map((schedule) => ({
    name: schedule.name,
    schedule: schedule.schedule,
    next_scheduled_run: nextRunLabel(schedule),
    enabled: schedule.enabled,
    raw: schedule,
  })),
);

/** Recover the strongly typed schedule from a `DataTable` slot row. */
function rowOf(row: unknown): Types.Schedule {
  return (row as unknown as ScheduleRow).raw;
}

function rowKey(row: unknown): string {
  const schedule = rowOf(row);
  return `${schedule.target.type}:${schedule.target.id}`;
}

function rowTargetType(row: unknown): string {
  return rowOf(row).target.type;
}

function rowTargetId(row: unknown) {
  return rowOf(row).target.id;
}

function rowSchedule(row: unknown) {
  return rowOf(row).schedule;
}

function rowScheduleError(row: unknown) {
  return rowOf(row).schedule_error;
}

function rowScheduleTimezone(row: unknown) {
  return rowOf(row).schedule_timezone;
}

function rowNextRun(row: unknown) {
  return nextRunLabel(rowOf(row));
}

function rowHasNextRun(row: unknown) {
  return !!rowOf(row).next_scheduled_run;
}

function rowEnabled(row: unknown) {
  return rowOf(row).enabled;
}

function rowTags(row: unknown) {
  return rowOf(row).tags;
}

/** The DataTable `sort.key` -> Core `sort_by` field (`Types.ScheduleSortBy`). */
const SORT_BY_KEY: Record<string, Types.ScheduleSortBy> = {
  name: Types.ScheduleSortBy.Name,
  schedule: Types.ScheduleSortBy.Schedule,
  next_scheduled_run: Types.ScheduleSortBy.NextRun,
  enabled: Types.ScheduleSortBy.Enabled,
};

/** The active DataTable sort, from the Core sort sent to `ListSchedules`. */
const tableSort = computed<DataTableSort | null>(() => {
  const sortBy = sort.value.sort_by;
  if (!sortBy) return null;
  const key = Object.keys(SORT_BY_KEY).find(
    (candidate) => SORT_BY_KEY[candidate] === sortBy,
  );
  return key ? { key, desc: sort.value.sort_desc ?? false } : null;
});

/** The DataTable sort -> Core `sort_by` / `sort_desc`. */
function onSort(next: DataTableSort | null) {
  const sortBy = next ? SORT_BY_KEY[next.key] : undefined;
  if (!next || !sortBy) {
    sort.value = {};
    return;
  }
  sort.value = { sort_by: sortBy, sort_desc: next.desc };
}
</script>

<template>
  <PageFrame :title="t('Schedules')" :subtitle="t('See an overview of your scheduled Actions and Procedures.')">
    <template #icon>
      <CalendarClock :size="20" aria-hidden="true" />
    </template>

    <div class="schedules">
      <div class="schedules__toolbar">
        <SearchInput v-model="search" :placeholder="t('Search schedules…')" />
        <TagsFilter :model-value="tags" @update:model-value="setTags" />
        <ListPagination
          v-model:page="page"
          :page-size="PAGE_SIZE"
          :has-next-page="hasNextPage"
        />
      </div>

      <DataTable
        :columns="columns"
        :rows="tableRows as unknown as Record<string, unknown>[]"
        :row-key="rowKey"
        :sort="tableSort"
        manual-sort
        :loading="schedulesQuery.isPending.value && schedulesQuery.isFetching.value"
        :empty-title="t('No schedules')"
        :empty-message="t('Schedules appear here once an Action or Procedure has a schedule expression.')"
        @update:sort="onSort"
      >
        <template #cell-name="{ row }">
          <ResourceLink
            :type="rowTargetType(row) as never"
            :id="rowTargetId(row)"
          />
        </template>

        <template #cell-schedule="{ row }">
          <code class="schedules__expression">{{ rowSchedule(row) }}</code>
          <Pill
            v-if="rowScheduleError(row)"
            small
            tone="danger"
            :title="rowScheduleError(row)"
          >
            {{ t("Error") }}
          </Pill>
          <span v-if="rowScheduleTimezone(row)" class="ak-muted">
            {{ rowScheduleTimezone(row) }}
          </span>
        </template>

        <template #cell-next_scheduled_run="{ row }">
          <span :class="{ 'ak-muted': !rowHasNextRun(row) }">
            {{ rowNextRun(row) }}
          </span>
        </template>

        <template #cell-enabled="{ row }">
          <ScheduleEnableSwitch
            :type="rowTargetType(row) as never"
            :target-id="rowTargetId(row)"
            :enabled="rowEnabled(row)"
          />
        </template>

        <template #cell-tags="{ row }">
          <ResourceTags
            :type="rowTargetType(row) as never"
            :id="rowTargetId(row)"
            :tags="rowTags(row)"
          />
        </template>
      </DataTable>
    </div>
  </PageFrame>
</template>

<style scoped>
.schedules {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
  min-width: 0;
}

.schedules__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.schedules__toolbar > :deep(.ak-pager-nav) {
  margin-left: auto;
}

/*
 * A schedule expression is short but unbreakable in practice (`0 3 * * *`,
 * `daily at 04:00`). Wrapping it inside a squeezed column produced one or two
 * characters per line at 320px, so the table keeps the column wide enough and
 * scrolls in its own card instead.
 */
.schedules :deep(table.ak-table) {
  min-width: 620px;
}

.schedules__expression {
  display: inline-block;
  margin-right: 6px;
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
