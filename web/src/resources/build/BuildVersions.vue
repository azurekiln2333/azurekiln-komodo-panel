<template>
  <div class="ak-config-layout">
    <CfgGroup :label="t('resources.build.versions.title')" with-border>
      <DataTable
        :columns="columns"
        :rows="rows"
        row-key="key"
        :loading="loading"
        :empty-title="t('resources.build.versions.empty')"
        :label="t('resources.build.versions.title')"
      >
        <template #cell-version="{ value }">
          <span class="ak-mono">{{ value }}</span>
        </template>
        <template #cell-builtAt="{ value }">{{ value }}</template>
      </DataTable>
    </CfgGroup>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRead } from "@/lib/hooks";
import { DataTable, type DataTableColumn } from "@/ui";
import CfgGroup from "./CfgGroup.vue";
import { useResourceT } from "./use-resource-t";
import { fmtTimestamp, fmtVersion } from "./resource-kit";

/** The version history Core keeps for a Build (ListBuildVersions). */
const props = defineProps<{ id: string }>();
const t = useResourceT();

const versionsResponse = useRead("ListBuildVersions", {
  build: props.id,
});
const versions = computed(() => versionsResponse.data.value ?? []);
const loading = computed(() => !!versionsResponse.isPending?.value);

interface VersionRow {
  key: string;
  version: string;
  builtAt: string;
  [key: string]: unknown;
}

/** The version history Core keeps for a Build (ListBuildVersions). */
const columns = computed<DataTableColumn[]>(() => [
  { key: "version", label: t("resources.build.versions.version"), numeric: true },
  { key: "builtAt", label: t("resources.build.versions.builtAt") },
]);

const rows = computed<VersionRow[]>(() =>
  versions.value.map((item, i) => ({
    key: `${i}-${fmtVersion(item.version)}`,
    version: fmtVersion(item.version),
    builtAt: fmtTimestamp(item.ts, t("resources.common.never")),
  })),
);
</script>
