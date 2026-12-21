<template>
  <header class="action-header">
    <div class="action-header__lead">
      <span class="action-header__icon" aria-hidden="true">
        <Play :size="18" aria-hidden="true" />
      </span>
      <div>
        <h1 class="action-header__name">{{ action?.name ?? props.id }}</h1>
        <div class="action-header__meta">
          <StatusBadge
            :label="state ?? t('resources.common.unknown')"
            :tone="tone"
          />
          <ScheduleErrorBadge :error="action?.info?.schedule_error" />
          <span v-if="action?.info?.next_scheduled_run" class="ak-muted">
            {{ t("resources.common.nextRun") }}:
            {{ fmtNextRun(action.info.next_scheduled_run) }}
          </span>
          <span v-else class="ak-muted">
            {{ t("resources.action.neverRun") }}
          </span>
        </div>
      </div>
    </div>
    <div class="action-header__actions"><slot name="actions" /></div>
  </header>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { Play } from "@/ui/ak-icons";
import type { Types } from "@/api/komodo-client";
import { StatusBadge } from "@/ui";
import { useListItem } from "@/lib/hooks";
import ScheduleErrorBadge from "@/components/common/ScheduleErrorBadge.vue";
import { actionStateIntention, fmtNextRun, intentionTone } from "./resource-kit";
import { useResourceT } from "./resource-kit";

/**
 * Action page header: name, state badge, next scheduled run, and the
 * `actions` slot the page puts the Run button in.
 */
const props = defineProps<{ id: string }>();
const t = useResourceT();

const action = computed(
  () => useListItem("Action", props.id) as Types.ActionListItem | undefined,
);
const state = computed(() => action.value?.info?.state);
const tone = computed(() => intentionTone(actionStateIntention(state.value)));
</script>
