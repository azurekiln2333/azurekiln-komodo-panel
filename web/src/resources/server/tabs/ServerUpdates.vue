<script setup lang="ts">
/**
 * Operations run against this Server: prunes, key rotations, batch
 * container actions, and anything else Core recorded as an Update with this
 * Server as its target.
 *
 * The update list is filtered by `target` in Core (a plain equality match on
 * a document field, which every user may send), then paged by Core itself —
 * unlike alerts, updates are ordered newest-first and paging them is what
 * the `next_page` cursor is for.
 */
import { computed } from "vue";
import { RouterLink } from "vue-router";
import type { Types } from "@/api/komodo-client";
import { useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { EmptyState, Pill, SectionCard } from "@/ui";
import { fmtDate } from "@/components/permissions/utils";

const props = defineProps<{ id: string }>();

const { t } = useI18n();

const updates = useRead(
  "ListUpdates",
  () => ({ query: { target: { type: "Server", id: props.id } } }),
  { refetchInterval: 30_000 },
);

const rows = computed<Types.UpdateListItem[]>(
  () => updates.data.value?.updates ?? [],
);

function tone(status: Types.UpdateStatus): "ok" | "warn" | "danger" | "default" {
  if (status === "Complete") return "ok";
  if (status === "InProgress") return "warn";
  return "default";
}

function statusLabel(status: Types.UpdateStatus): string {
  if (status === "Complete") return t("updates.complete");
  if (status === "InProgress") return t("updates.inProgress");
  return t("updates.queued");
}
</script>

<template>
  <SectionCard :title="t('updates.title')" :loading="updates.isPending.value">
    <template #actions>
      <RouterLink
        class="ak-btn is-sm is-ghost"
        :to="`/updates?type=Server&id=${props.id}`"
      >
        {{ t("common.viewAll") }}
      </RouterLink>
    </template>

    <EmptyState
      v-if="updates.data.value && !rows.length"
      :title="t('updates.noUpdates')"
      compact
    />

    <ul v-else class="update-rows">
      <li v-for="row in rows" :key="row.id" class="update-row">
        <RouterLink class="update-op" :to="`/updates/${row.id}`">
          {{ row.operation }}
        </RouterLink>

        <span class="update-meta ak-muted ak-small">
          {{ fmtDate(new Date(row.start_ts)) }} · {{ row.username || row.operator }}
        </span>

        <Pill small :tone="tone(row.status)">{{ statusLabel(row.status) }}</Pill>

        <Pill v-if="row.no_op" small>{{ t("updates.noOp") }}</Pill>
      </li>
    </ul>
  </SectionCard>
</template>

<style scoped>
.update-rows {
  display: grid;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.update-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  padding: 7px 8px;
  min-width: 0;
  border-bottom: 1px solid var(--border);
}

.update-row:last-child {
  border-bottom: none;
}

.update-op {
  flex: 0 1 auto;
  min-width: 0;
  color: var(--text);
  font-family: var(--mono);
  font-size: 12px;
  font-weight: 550;
  text-decoration: none;
  overflow-wrap: anywhere;
}

.update-op:hover {
  color: var(--accent);
  text-decoration: underline;
}

.update-meta {
  flex: 1 1 160px;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
