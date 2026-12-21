<script setup lang="ts">
/**
 * The Stack's Updates tab: the Core `Update` records whose target is this
 * Stack (deploy, pull, refresh, check for update, ...).
 *
 * Reads `ListUpdates` filtered to the Stack and renders the operation, status
 * and timestamp of each, with a link to the Updates page for the full record.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import { EmptyState, Panel, StatusBadge } from "@/ui";

const props = defineProps<{ stackId: string }>();

const { t } = useI18n();

const updates = useRead(
  "ListUpdates",
  () => ({ query: { "target.type": "Stack", "target.id": props.stackId } }),
  { refetchInterval: 15_000 },
);

interface UpdateRow {
  id?: string;
  operation?: string;
  status?: string;
  start_ts?: number;
}

/** `start_ts` is an i64 (epoch seconds); Core sends it as a number. */
function when(ts: number | undefined): string {
  if (!ts) return "";
  const date = new Date(ts * 1000);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString();
}

const rows = computed<UpdateRow[]>(() => {
  const data = updates.data.value as unknown as { updates?: UpdateRow[] } | undefined;
  return (data?.updates ?? [])
    .filter((update) => update.status !== "NoOp")
    .sort((a, b) => (b.start_ts ?? 0) - (a.start_ts ?? 0));
});

function tone(status: string | undefined): "running" | "building" | "error" | "unknown" {
  switch (status) {
    case "Complete":
      return "running";
    case "InProgress":
      return "building";
    case "Queued":
      return "unknown";
    default:
      return "error";
  }
}
</script>

<template>
  <Panel :title="t('stacks.updates.title')" :subtitle="t('stacks.updates.hint')">
    <ul v-if="rows.length" class="stack-updates">
      <li v-for="update in rows" :key="update.id ?? update.operation" class="stack-updates__row">
        <RouterLink
          class="stack-updates__operation"
          :to="update.id ? `/updates/${update.id}` : '/updates'"
        >
          {{ update.operation ?? t("stacks.updates.unknown") }}
        </RouterLink>
        <StatusBadge :label="update.status ?? t('stacks.state.unknown')" :tone="tone(update.status)" />
        <span class="ak-small ak-muted">{{ when(update.start_ts) }}</span>
      </li>
    </ul>
    <EmptyState
      v-else
      :title="t('stacks.updates.empty')"
      :message="t('stacks.updates.emptyHint')"
    />
  </Panel>
</template>

<style scoped>
.stack-updates {
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.stack-updates__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 7px 2px;
  border-bottom: 1px solid var(--border);
}

.stack-updates__row:last-child {
  border-bottom: none;
}

.stack-updates__operation {
  color: inherit;
  font-weight: 550;
  text-decoration: none;
}

.stack-updates__operation:hover {
  color: var(--accent);
  text-decoration: underline;
}
</style>
