<template>
  <div class="build-table">
    <table class="tbl">
      <thead>
        <tr>
          <th>{{ t("resources.common.name") }}</th>
          <th>{{ t("resources.build.table.source") }}</th>
          <th>{{ t("resources.build.table.version") }}</th>
          <th>{{ t("resources.common.state") }}</th>
          <th>{{ t("resources.common.tags") }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in resources" :key="row.id">
          <td>
            <ResourceLink type="Build" :id="row.id" />
          </td>
          <td>
            <FileSource :info="row.info" />
          </td>
          <td class="num">{{ fmtVersion(row.info.version) }}</td>
          <td><BuildState :id="row.id" /></td>
          <td>
            <span v-for="tag in row.tags ?? []" :key="tag" class="pill pill-tag">
              {{ tag }}
            </span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import type { Types } from "@/api/komodo-client";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import FileSource from "@/components/common/FileSource.vue";
import BuildState from "./BuildState.vue";
import { useResourceT } from "./use-resource-t";
import { fmtVersion } from "./resource-kit";

/**
 * The Builds list table: name, source, version, state, tags. Columns and
 * sort keys match the official Komodo BuildTable (`SORT_KEYS.Build`).
 */
defineProps<{ resources: Types.BuildListItem[] }>();
const t = useResourceT();
</script>
