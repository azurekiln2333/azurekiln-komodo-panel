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

<style scoped>
.action-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
}

.action-header__lead {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  flex: 1 1 260px;
  min-width: 0;
}

.action-header__icon {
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

.action-header__name {
  color: var(--ak-ink);
  font-size: 18px;
  font-weight: 650;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.action-header__meta {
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

.action-header__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
</style>
