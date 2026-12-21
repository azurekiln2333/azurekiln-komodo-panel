<script setup lang="ts">
/**
 * Tag chips for a Server row.
 *
 * Tag ids are resolved against the cached `ListTags`; an id whose tag was
 * deleted simply renders nothing rather than an empty grey chip.
 */
import { computed } from "vue";
import { useRead } from "@/lib/hooks";
import { tr } from "../labels";

const props = withDefaults(defineProps<{ tagIds: string[]; max?: number }>(), {
  max: 3,
});

const allTags = useRead("ListTags", {}).data;

const resolved = computed(() => {
  const byId = new Map<string, { name: string; color?: string }>();
  for (const tag of allTags.value ?? []) {
    byId.set(tag._id?.$oid ?? "", { name: tag.name, color: tag.color });
  }
  return props.tagIds
    .map((id) => byId.get(id))
    .filter((tag): tag is { name: string; color?: string } => !!tag);
});

const shown = computed(() => resolved.value.slice(0, props.max));
const overflow = computed(() => Math.max(0, resolved.value.length - props.max));
</script>

<template>
  <div v-if="resolved.length" class="tag-row">
    <span v-for="tag in shown" :key="tag.name" class="tag-chip">
      {{ tag.name }}
    </span>
    <span
      v-if="overflow"
      class="tag-chip tag-more"
      :title="tr('docker.moreTags', { count: overflow })"
    >
      +{{ overflow }}
    </span>
  </div>
  <span v-else class="ak-muted">—</span>
</template>

<style scoped>
.tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.tag-chip {
  padding: 1px 7px;
  font-size: 11px;
  font-weight: 600;
  color: var(--accent-text);
  background: var(--accent-weak);
  border-radius: 999px;
}

.tag-more {
  color: var(--muted);
  background: var(--panel-3);
}
</style>
