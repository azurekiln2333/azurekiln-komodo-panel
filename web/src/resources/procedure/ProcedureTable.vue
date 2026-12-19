<template>
  <div class="procedure-table">
    <table class="tbl">
      <thead>
        <tr>
          <th>{{ t("resources.common.name") }}</th>
          <th>{{ t("resources.common.state") }}</th>
          <th>{{ t("resources.procedure.stages") }}</th>
          <th>{{ t("resources.common.schedule") }}</th>
          <th>{{ t("resources.common.tags") }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in resources" :key="row.id">
          <td>
            <ResourceLink type="Procedure" :id="row.id" />
          </td>
          <td><ProcedureState :id="row.id" /></td>
          <td class="num">{{ stageCount(row.info?.stages) }}</td>
          <td>
            <span v-if="row.info?.next_scheduled_run" class="mono">
              {{ fmtNextRun(row.info.next_scheduled_run) }}
            </span>
            <span v-else class="muted">{{ t("resources.common.notScheduled") }}</span>
            <ScheduleErrorBadge :error="row.info?.schedule_error" />
          </td>
          <td>
            <span class="row-tags">
              <TagBadge
                v-for="tag in row.tags ?? []"
                :key="tag"
                :name="tag"
                small
              />
            </span>
          </td>
        </tr>
      </tbody>
    </table>

    <p v-if="!resources.length" class="muted">
      {{ t("resources.common.empty") }}
    </p>
  </div>
</template>

<script setup lang="ts">
import type { Types } from "@/api/komodo-client";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import ScheduleErrorBadge from "@/components/common/ScheduleErrorBadge.vue";
import TagBadge from "@/components/common/TagBadge.vue";
import ProcedureState from "./ProcedureState.vue";
import { fmtNextRun } from "./procedure-lib";
import { useResourceT } from "./resource-kit";

/**
 * The Procedures list table: name, state, stage count, schedule, tags.
 * Sort keys match `SORT_KEYS.Procedure` (Name, State, NextRun).
 */
const props = defineProps<{ resources: Types.ProcedureListItem[] }>();
const t = useResourceT();

function stageCount(count: number | undefined): string {
  const n = count ?? 0;
  return n === 1
    ? t("resources.procedure.stageCount", { count: n })
    : t("resources.procedure.stageCountPlural", { count: n });
}

void props;
</script>
