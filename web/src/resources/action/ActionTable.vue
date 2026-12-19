<template>
  <div class="action-table">
    <table class="tbl">
      <thead>
        <tr>
          <th>{{ t("resources.common.name") }}</th>
          <th>{{ t("resources.common.state") }}</th>
          <th>{{ t("resources.common.schedule") }}</th>
          <th>{{ t("resources.common.nextRun") }}</th>
          <th>{{ t("resources.common.tags") }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="row in resources" :key="row.id">
          <td>
            <ResourceLink type="Action" :id="row.id" />
          </td>
          <td><ActionState :id="row.id" /></td>
          <td>
            <span v-if="row.info?.next_scheduled_run" class="mono">
              {{ fmtNextRun(row.info.next_scheduled_run) }}
            </span>
            <span v-else class="muted">{{ t("resources.common.notScheduled") }}</span>
            <ScheduleErrorBadge :error="row.info?.schedule_error" />
          </td>
          <td>
            <span v-if="row.info?.last_run_at" class="mono">
              {{ fmtNextRun(row.info.last_run_at) }}
            </span>
            <span v-else class="muted">{{ t("resources.action.neverRun") }}</span>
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
import ActionState from "./ActionState.vue";
import { fmtNextRun } from "./resource-kit";
import { useResourceT } from "./resource-kit";

/**
 * The Actions list table: name, state, schedule, next / last run, tags.
 * Sort keys match `SORT_KEYS.Action` (Name, State, NextRun).
 */
const props = defineProps<{ resources: Types.ActionListItem[] }>();
const t = useResourceT();
void props;
</script>
