<template>
  <div class="cfg-shell">
    <CfgGroup :label="t('resources.build.deployments.title')" with-border>
      <p v-if="!deployments?.length" class="cfg-row-desc">
        {{ t("resources.build.deployments.empty") }}
      </p>
      <table v-else class="tbl">
        <thead>
          <tr>
            <th>{{ t("resources.common.name") }}</th>
            <th>{{ t("resources.common.state") }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="deployment in deployments" :key="deployment.id">
            <td>
              <ResourceLink type="Deployment" :id="deployment.id" />
            </td>
            <td>{{ deployment.info?.state ?? t("resources.common.unknown") }}</td>
          </tr>
        </tbody>
      </table>
    </CfgGroup>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRead } from "@/lib/hooks";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import CfgGroup from "./CfgGroup.vue";
import { useResourceT } from "./use-resource-t";

/** Deployments whose image comes from this Build. */
const props = defineProps<{ id: string }>();
const t = useResourceT();

const deploymentsResponse = useRead("ListDeployments", () => ({
  query: { specific: { build_ids: [props.id] } },
}));
const deployments = computed(() => deploymentsResponse.data.value ?? []);
</script>
