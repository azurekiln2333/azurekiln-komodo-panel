<script setup lang="ts">
/**
 * The Komodo Updates recorded against this Deployment (`ListUpdates` filtered
 * by the `Deployment` target): deploy / pull / stop operations with their
 * status, operator and timings.
 */
import { computed } from "vue";
import { History } from "@/ui/ak-icons";
import { Types } from "@/api/komodo-client";
import { useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { EmptyState, Pill } from "@/ui";
import { fmtDate } from "@/components/permissions/utils";

const props = defineProps<{ deploymentId: string }>();

const { t } = useI18n();

const updates = useRead(
  "ListUpdates",
  () => ({
    query: { target: { type: "Deployment", id: props.deploymentId } },
    page: 0,
  }),
  { enabled: computed(() => !!props.deploymentId), refetchInterval: 20_000 },
);

const rows = computed<Types.UpdateListItem[]>(() => updates.data.value?.updates ?? []);

function statusTone(status: Types.UpdateStatus): "ok" | "warn" | "default" {
  if (status === Types.UpdateStatus.Complete) return "ok";
  if (status === Types.UpdateStatus.InProgress) return "warn";
  return "default";
}

function statusLabel(status: Types.UpdateStatus): string {
  switch (status) {
    case Types.UpdateStatus.Queued:
      return t("updates.queued");
    case Types.UpdateStatus.InProgress:
      return t("updates.inProgress");
    case Types.UpdateStatus.Complete:
      return t("updates.complete");
    default:
      return String(status);
  }
}
</script>

<template>
  <div class="deploy-updates">
    <p v-if="updates.isPending.value" class="ak-small ak-muted">{{ t("common.loading") }}</p>
    <EmptyState
      v-else-if="!rows.length"
      :title="t('updates.noUpdates')"
      :message="t('updates.none')"
    >
      <template #icon><History :size="20" /></template>
    </EmptyState>
    <ul v-else class="deploy-updates__list">
      <li v-for="row in rows" :key="row.id" class="deploy-updates__row">
        <span class="deploy-updates__op">{{ row.operation }}</span>
        <Pill :tone="row.success ? 'ok' : 'danger'" small>
          {{ row.success ? t("updates.success") : t("updates.failed") }}
        </Pill>
        <Pill v-if="row.no_op" small>{{ t("updates.noOp") }}</Pill>
        <Pill :tone="statusTone(row.status)" small>{{ statusLabel(row.status) }}</Pill>
        <span class="deploy-updates__meta ak-muted ak-small">
          {{ fmtDate(new Date(Number(row.start_ts))) }}
          <template v-if="row.username"> · {{ row.username }}</template>
        </span>
        <span v-if="row.version" class="deploy-updates__version ak-muted ak-small">
          {{ row.version.major }}.{{ row.version.minor }}.{{ row.version.patch }}
        </span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.deploy-updates {
  display: grid;
  gap: 10px;
  min-width: 0;
}
.deploy-updates__list {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.deploy-updates__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  background: var(--panel-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-8, 8px);
  font-size: 0.85rem;
}
.deploy-updates__op {
  font-weight: 600;
  color: var(--text);
}

.deploy-updates__meta,
.deploy-updates__version {
  min-width: 0;
  overflow-wrap: anywhere;
}
</style>
