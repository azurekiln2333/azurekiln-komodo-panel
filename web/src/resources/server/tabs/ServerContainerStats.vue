<script setup lang="ts">
/**
 * Per-container stats for a Server.
 *
 * `ListContainers` returns a `stats` block only for running containers
 * Periphery has a live sample for, so the table filters to those. The
 * "show" toggle persists per user: a dashboard-watcher who collapsed the
 * table does not want it open on every reload.
 */
import { computed, ref } from "vue";
import { useRead, useLocalStorage } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { DataTable, SectionCard, SearchInput, Switch, type DataTableColumn } from "@/ui";

const props = defineProps<{
  id: string;
  enabled: boolean;
}>();

const { t } = useI18n();

const show = useLocalStorage<boolean>("server-stats-containers-show-v2", true);
const search = ref("");

const { data, isPending } = useRead(
  "ListContainers",
  () => ({ server: props.id }),
  { enabled: () => props.enabled, refetchInterval: 10_000 },
);

const columns = computed<DataTableColumn[]>(() => [
  { key: "name", label: t("common.name"), wrap: true },
  { key: "cpu", label: t("stats.cpu"), numeric: true, sortable: true },
  { key: "mem", label: t("stats.memory"), numeric: true, sortable: true },
  { key: "memUsage", label: "MEM", numeric: true, hideOnSmall: true },
  { key: "net", label: t("stats.network"), numeric: true, hideOnSmall: true },
  { key: "block", label: t("stats.disk"), numeric: true, hideOnSmall: true },
]);

type Row = Record<string, unknown> & { name: string };

const rows = computed<Row[]>(() => {
  const containers = data.value ?? [];
  const needle = search.value.trim().toLowerCase();
  return containers
    .filter((container) => !!container.stats)
    .filter((container) =>
      needle.length === 0 ? true : container.name.toLowerCase().includes(needle),
    )
    .map((container) => {
      const stats = container.stats!;
      return {
        name: container.name,
        cpu: stats.cpu_perc,
        mem: stats.mem_perc,
        memUsage: stats.mem_usage,
        net: stats.net_io,
        block: stats.block_io,
      };
    });
});
</script>

<template>
  <SectionCard :title="t('docker.containers')">
    <template #actions>
      <div class="actions">
        <SearchInput
          v-if="show"
          v-model="search"
          :placeholder="t('common.search')"
        />
        <label class="toggle">
          <span>{{ t("common.show") }}</span>
          <Switch
            :model-value="show"
            :aria-label="t('common.show')"
            @update:model-value="show = $event"
          />
        </label>
      </div>
    </template>

    <DataTable
      v-if="show"
      :columns="columns"
      :rows="rows"
      :row-key="(row) => String(row.name)"
      :loading="isPending"
      :empty-title="t('docker.containers')"
      :empty-message="t('common.emptyHint')"
    />
  </SectionCard>
</template>

<style scoped>
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--muted);
  white-space: nowrap;
}
</style>
