<template>
  <header class="procedure-header">
    <div class="procedure-header__lead">
      <span class="procedure-header__icon" aria-hidden="true">
        <ListOrdered :size="18" aria-hidden="true" />
      </span>
      <div>
        <h1 class="procedure-header__name">{{ procedure?.name ?? props.id }}</h1>
        <div class="procedure-header__meta">
          <StatusBadge
            :label="state ?? t('resources.common.unknown')"
            :tone="tone"
          />
          <span class="ak-muted">{{ stageText }}</span>
          <ScheduleErrorBadge :error="procedure?.info?.schedule_error" />
          <span v-if="procedure?.info?.next_scheduled_run" class="ak-muted">
            {{ t("resources.common.nextRun") }}:
            {{ fmtNextRun(procedure.info.next_scheduled_run) }}
          </span>
        </div>
      </div>
    </div>
    <div class="procedure-header__actions"><slot name="actions" /></div>
  </header>
</template>

<style scoped>
.procedure-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
}

.procedure-header__lead {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  flex: 1 1 260px;
  min-width: 0;
}

.procedure-header__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 36px;
  width: 36px;
  height: 36px;
  border-radius: var(--ak-radius-md);
  background: var(--ak-primary-soft);
  color: var(--ak-primary-text);
}

.procedure-header__name {
  color: var(--ak-ink);
  font-size: 18px;
  font-weight: 650;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.procedure-header__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 2px;
  min-width: 0;
  color: var(--ak-muted);
  font-size: 12.5px;
  line-height: 1.6;
}

.procedure-header__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
</style>

<script setup lang="ts">
import { computed } from "vue";
import { ListOrdered } from "@/ui/ak-icons";
import type { Types } from "@/api/komodo-client";
import { StatusBadge } from "@/ui";
import { useListItem } from "@/lib/hooks";
import ScheduleErrorBadge from "@/components/common/ScheduleErrorBadge.vue";
import {
  fmtNextRun,
  intentionTone,
  procedureStateIntention,
} from "./procedure-lib";
import { useResourceT } from "./resource-kit";

/**
 * Procedure page header: name, state badge, stage count, next scheduled
 * run, and the `actions` slot the page puts the Run button in.
 */
const props = defineProps<{ id: string }>();
const t = useResourceT();

const procedure = computed(
  () => useListItem("Procedure", props.id) as Types.ProcedureListItem | undefined,
);
const state = computed(() => procedure.value?.info?.state);
const tone = computed(() =>
  intentionTone(procedureStateIntention(state.value)),
);

const stageText = computed(() => {
  const n = procedure.value?.info?.stages ?? 0;
  return n === 1
    ? t("resources.procedure.stageCount", { count: n })
    : t("resources.procedure.stageCountPlural", { count: n });
});
</script>
