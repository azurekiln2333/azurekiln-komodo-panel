<template>
  <select
    class="ak-select res-select"
    :value="selected ?? ''"
    :disabled="disabled"
    :aria-label="type"
    @change="onChange"
  >
    <option value="">{{ placeholder || type }}</option>
    <option v-for="item in items" :key="item.id" :value="item.id">
      {{ item.name }}
    </option>
  </select>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useRead } from "@/lib/hooks";
import type { UsableResource } from "@/lib/targets";

/**
 * A single-resource picker for the Procedure / Action editors.
 *
 * The shared `@/resources/shared/ResourceSelector.vue` is owned by another
 * slice and is not part of this tree yet, so these two folders carry their
 * own: a plain `<select>` over `List<Type>s`, filtered by the same search
 * box as the table when one is present. Every bundle here needs exactly
 * this much.
 */
const props = withDefaults(
  defineProps<{
    type: UsableResource;
    selected?: string;
    placeholder?: string;
    disabled?: boolean;
    /** Only offer these ids (eg. the resource's own children). */
    ids?: string[];
  }>(),
  { selected: "", placeholder: "", disabled: false, ids: undefined },
);

const emit = defineEmits<{ select: [id: string] }>();

const listQuery = useRead(
  `List${props.type}s` as never,
  { limit: 0 } as never,
);
const items = computed(() => {
  const list = listQuery.data.value ?? [];
  const rows = list as Array<{ id: string; name: string }>;
  if (!props.ids) return rows;
  const allowed = new Set(props.ids);
  return rows.filter((row) => allowed.has(row.id));
});

function onChange(event: Event) {
  emit("select", (event.target as HTMLSelectElement).value);
}
</script>

<style scoped>
.res-select {
  width: 100%;
  min-width: 0;
  max-width: 100%;
}
</style>
