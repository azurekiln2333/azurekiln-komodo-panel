<template>
  <div class="cfg-shell">
    <CfgGroup :label="t('resources.build.versions.title')" with-border>
      <p v-if="!versions?.length" class="cfg-row-desc">
        {{ t("resources.build.versions.empty") }}
      </p>
      <table v-else class="tbl">
        <thead>
          <tr>
            <th>{{ t("resources.build.versions.version") }}</th>
            <th>{{ t("resources.build.versions.builtAt") }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(item, i) in versions" :key="i">
            <td class="num">{{ fmtVersion(item.version) }}</td>
            <td>{{ fmtTimestamp(item.ts, t("resources.common.never")) }}</td>
          </tr>
        </tbody>
      </table>
    </CfgGroup>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRead } from "@/lib/hooks";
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
</script>
