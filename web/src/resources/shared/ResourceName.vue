<script lang="ts">
/**
 * The default component, also exported under its own name: the pages use
 * both `import X from` and `import { X } from`.
 */
export { default as ResourceName } from "./ResourceName.vue";
</script>

<script setup lang="ts">
/**
 * The resource name as plain text, keeping the last known name while a
 * deleted resource drops out of the list (so a delete toast does not read
 * "unknown"). Ported from `komodo-main/ui/src/resources/name.tsx`.
 */
import { computed, ref, watch } from "vue";
import type { UsableResource } from "@/lib/targets";
import { useListItem } from "@/lib/hooks";
import { deletedResourceName } from "@/lib/deleted-resources";
import { useI18n } from "@/i18n";

const props = defineProps<{
  type: UsableResource;
  id: string;
  /** The id field holds the resource name. */
  useName?: boolean;
}>();

const { t } = useI18n();

const current = computed(
  () => useListItem(props.type, props.id, props.useName)?.name,
);

const last = ref<{ id: string; name: string | undefined }>({
  id: props.id,
  name: current.value,
});

watch([current, () => props.id], ([name, id]) => {
  if (last.value.id !== id || (name && name !== last.value.name)) {
    last.value = { id, name };
  }
});

const name = computed(
  () =>
    current.value ??
    (last.value.id === props.id ? last.value.name : undefined) ??
    deletedResourceName(props.id) ??
    t("common.unknown"),
);
</script>

<template>
  <span class="resource-name">{{ name }}</span>
</template>

<style scoped>
/* Long resource names wrap rather than pushing their row wider. */
.resource-name {
  min-width: 0;
  overflow-wrap: anywhere;
}
</style>
