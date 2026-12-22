<script setup lang="ts">
/**
 * Scrolling list of updates for a `ListUpdates` query.
 *
 * The list is the same component everywhere it appears (a resource's Updates
 * section, the topbar, the global updates page): the caller owns the query,
 * this owns the rows, the empty state and the "show all" footer.
 */
import { computed } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import Button from "@/ui/Button.vue";
import UpdateRow from "./UpdateRow.vue";

const props = withDefaults(
  defineProps<{
    /** The Mongo query sent to `ListUpdates`. */
    query?: Types.ListUpdates["query"];
    /** Page of updates (0 is the most recent). */
    page?: number;
    /** Trim the rows to the most recent N. */
    max?: number;
    /** Route of the full, filtered list ("Show all"). */
    showAllLink?: string;
    /** Show the target resource line under each row. */
    showTarget?: boolean;
    /** Show who ran the operation. */
    showOperator?: boolean;
    /** Dim / skeleton state from the caller. */
    loading?: boolean;
    /** Poll while an update may still be running. */
    refetchInterval?: number;
  }>(),
  {
    page: 0,
    showTarget: true,
    showOperator: false,
    loading: false,
    refetchInterval: undefined,
  },
);

const emit = defineEmits<{
  (e: "open", id: string): void;
}>();

const { t } = useI18n();

const updates = useRead(
  "ListUpdates",
  () => ({ query: props.query, page: props.page }),
  {
    enabled: () => props.query !== undefined,
    refetchInterval: () => props.refetchInterval,
    placeholderData: "keepPrevious",
  },
).data;

const all = computed(() => updates.value?.updates ?? []);
const rows = computed(() =>
  props.max === undefined ? all.value : all.value.slice(0, props.max),
);
const hasNextPage = computed(
  () => typeof updates.value?.next_page === "number",
);
</script>

<template>
  <div class="update-list">
    <div v-if="props.loading && !rows.length" class="update-list-loading ak-muted ak-small">
      {{ t("common.loading") }}
    </div>

    <UpdateRow
      v-for="(update, index) in rows"
      :key="update.id"
      :update="update"
      :accent="index % 2 === 0"
      :show-target="props.showTarget"
      :show-operator="props.showOperator"
      @open="emit('open', $event)"
    />

    <div v-if="!rows.length && !props.loading" class="update-list-empty ak-muted ak-small">
      {{ t("updates.noUpdates") }}
    </div>

    <Button
      v-if="props.showAllLink && hasNextPage"
      variant="ghost"
      size="sm"
      block
      :to="props.showAllLink"
    >
      {{ t("common.viewAll") }}
    </Button>
  </div>
</template>

<style scoped>
.update-list {
  display: grid;
  gap: 0;
  min-width: 0;
  overflow-x: auto;
  overflow-y: visible;
}
.update-list-loading,
.update-list-empty {
  padding: 12px 14px;
}
</style>
