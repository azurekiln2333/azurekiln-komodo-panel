<script setup lang="ts">
/**
 * Row of tag chips with optional removal.
 *
 * `tagIds` is what Komodo stores on a resource; the names and colours come
 * from the `ListTags` query so a renamed tag updates everywhere at once. While
 * that query is in flight each chip shows a spinner instead of "Unknown".
 */
import { computed } from "vue";
import { useRead } from "@/lib/hooks";
import TagBadge from "./TagBadge.vue";
import { TAG_COLORS } from "./tag-colors";

const props = withDefaults(
  defineProps<{
    tagIds: string[];
    /** Emits when a chip is clicked (filter by tag). */
    clickable?: boolean;
    /** Renders a remove affordance per chip. */
    removable?: boolean;
    /** Caps how many chips before collapsing into "+N". */
    max?: number;
  }>(),
  { clickable: false, removable: false, max: 0 },
);

const emit = defineEmits<{
  (e: "remove", tagId: string): void;
  (e: "click", tagId: string): void;
}>();

interface TagRow {
  _id?: { $oid?: string } | string;
  id?: string;
  name?: string;
  color?: string;
}

const tagsQuery = useRead("ListTags", {}) as unknown as {
  data?: unknown;
  isPending?: unknown;
};

function unwrap<T>(value: unknown): T | undefined {
  return (value && typeof value === "object" && "value" in value
    ? (value as { value: T }).value
    : value) as T | undefined;
}

const allTags = computed<TagRow[]>(() => unwrap<TagRow[]>(tagsQuery.data) ?? []);

/**
 * The id -> tag map. Core stores tag ids on resources, so a chip's label
 * must always be resolved from `ListTags`; a bare id is not a label.
 * `ListTags` rows expose `_id` as `{ $oid }` (and sometimes a plain `id`).
 */
const tagsById = computed(() => {
  const map = new Map<string, TagRow>();
  for (const tag of allTags.value) {
    const id = idOf(tag);
    if (id) map.set(id, tag);
  }
  return map;
});

const loading = computed(() => {
  const seen = unwrap<boolean>(tagsQuery.isPending);
  return seen === true;
});

function idOf(tag: TagRow): string {
  const raw = tag._id;
  if (typeof raw === "string") return raw;
  return raw?.$oid ?? tag.id ?? "";
}

const resolved = computed(() =>
  props.tagIds.map((id) => {
    const tag = tagsById.value.get(id);
    return {
      id,
      name: tag?.name,
      color: tag?.color ? TAG_COLORS[tag.color] ?? TAG_COLORS.Slate : undefined,
    };
  }),
);

const shown = computed(() =>
  props.max > 0 ? resolved.value.slice(0, props.max) : resolved.value,
);

const overflow = computed(() =>
  props.max > 0 ? Math.max(0, resolved.value.length - props.max) : 0,
);
</script>

<template>
  <span v-if="tagIds.length" class="tag-list">
    <TagBadge
      v-for="tag in shown"
      :key="tag.id"
      :name="tag.name"
      :color="tag.color"
      :loading="loading"
      :removable="removable"
      small
      @remove="emit('remove', tag.id)"
      @click="clickable && emit('click', tag.id)"
    />
    <span v-if="overflow > 0" class="ak-badge is-sm">+{{ overflow }}</span>
  </span>
</template>

<style scoped>
.tag-list {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
</style>
