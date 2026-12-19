<template>
  <ResourceSelector
    :type="type"
    :selected="selected"
    :placeholder="placeholder"
    :disabled="disabled"
    :clearable="clearable"
    :templates="templates as Types.TemplatesQueryBehavior | undefined"
    @select="(id: string) => emit('select', id)"
  />
</template>

<script setup lang="ts">
import type { Types } from "@/api/komodo-client";
import ResourceSelector from "@/resources/shared/ResourceSelector.vue";
import type { UsableResource } from "@/resources/shared/types";

/**
 * Picks one resource of a type. `clearable` allows emptying the selection
 * (used for optional links such as a Build's `builder_id` or `linked_repo`).
 */
withDefaults(
  defineProps<{
    type: UsableResource;
    selected?: string;
    placeholder?: string;
    disabled?: boolean;
    clearable?: boolean;
    templates?: string;
  }>(),
  {
    selected: "",
    placeholder: "",
    disabled: false,
    clearable: false,
    templates: undefined,
  },
);

const emit = defineEmits<{ select: [id: string] }>();
</script>
