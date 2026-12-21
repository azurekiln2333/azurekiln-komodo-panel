<script setup lang="ts">
/**
 * Page-number pagination for the paginated `List<Resource>` calls.
 *
 * Komodo sets `default_pagination_limit` in Core (0 disables pagination
 * entirely); callers pass `pageSize: Infinity` in that case and the control
 * hides itself, since there is never a next page.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";

const props = withDefaults(
  defineProps<{
    /** Zero-based page index. */
    page: number;
    /** Items per page; `Infinity` hides the control. */
    pageSize?: number;
    /** Whether a further page may exist (server-side lists can't know). */
    hasNextPage?: boolean;
    /** Total count, when the server reports one. */
    total?: number;
    /** How many numbered buttons to show around the current page. */
    window?: number;
  }>(),
  { pageSize: 30, hasNextPage: true, window: 1 },
);

const emit = defineEmits<{
  (e: "update:page", page: number): void;
}>();

const { t } = useI18n();

const pageCount = computed(() => {
  if (!Number.isFinite(props.pageSize)) return 1;
  if (props.total != null) {
    return Math.max(1, Math.ceil(props.total / props.pageSize));
  }
  // Without a total the only certainty is "one more page may exist".
  return props.hasNextPage ? props.page + 2 : props.page + 1;
});

const visible = computed(() => {
  if (!Number.isFinite(props.pageSize)) return false;
  return pageCount.value > 1 || props.page > 0;
});

/** Pages to draw: the window around the current page, plus both ends. */
const pages = computed<Array<number | "gap">>(() => {
  const count = pageCount.value;
  const last = count - 1;
  const from = Math.max(0, props.page - props.window);
  const to = Math.min(last, props.page + props.window);
  const items: Array<number | "gap"> = [];

  if (from > 0) {
    items.push(0);
    if (from > 1) items.push("gap");
  }
  for (let i = from; i <= to; i += 1) items.push(i);
  if (to < last) {
    if (to < last - 1) items.push("gap");
    items.push(last);
  }
  return items;
});

function go(page: number) {
  if (page < 0 || page > pageCount.value - 1 || page === props.page) return;
  emit("update:page", page);
}
</script>

<template>
  <nav v-if="visible" class="ak-pager-nav" :aria-label="t('common.pagination')">
    <button
      class="ak-page-num"
      type="button"
      :disabled="page === 0"
      :aria-label="t('common.firstPage')"
      @click="go(0)"
    >
      «
    </button>
    <button
      class="ak-page-num"
      type="button"
      :disabled="page === 0"
      :aria-label="t('common.previousPage')"
      @click="go(page - 1)"
    >
      ‹
    </button>

    <template v-for="(item, index) in pages" :key="`${item}-${index}`">
      <span v-if="item === 'gap'" class="ak-muted ak-small">…</span>
      <button
        v-else
        class="ak-page-num"
        :class="{ 'is-current': item === page }"
        type="button"
        :aria-current="item === page ? 'page' : undefined"
        @click="go(item)"
      >
        {{ item + 1 }}
      </button>
    </template>

    <button
      class="ak-page-num"
      type="button"
      :disabled="page >= pageCount - 1"
      :aria-label="t('common.nextPage')"
      @click="go(page + 1)"
    >
      ›
    </button>
    <button
      class="ak-page-num"
      type="button"
      :disabled="page >= pageCount - 1"
      :aria-label="t('common.lastPage')"
      @click="go(pageCount - 1)"
    >
      »
    </button>
  </nav>
</template>
