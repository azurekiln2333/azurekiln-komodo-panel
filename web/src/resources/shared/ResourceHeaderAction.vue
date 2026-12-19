<script lang="ts">
/**
 * The default component, also exported under its own name: the pages use
 * both `import X from` and `import { X } from`.
 */
export { default as ResourceHeaderAction } from "./ResourceHeaderAction.vue";
</script>

<script setup lang="ts">
/**
 * The actions to the right of a resource page header: the template switch
 * and the delete dialog.
 *
 * Ported from `komodo-main/ui/src/resources/header-action.tsx`.
 */
import type { Types } from "@/api/komodo-client";
import type { UsableResource } from "@/lib/targets";
import TemplateSwitch from "@/components/common/TemplateSwitch.vue";
import DeleteResource from "./DeleteResource.vue";

withDefaults(
  defineProps<{
    type: UsableResource;
    id: string;
    resource?: Types.ResourceListItem<unknown>;
  }>(),
  { resource: undefined },
);
</script>

<template>
  <div class="resource-header-action">
    <TemplateSwitch
      :type="type"
      :id="id"
      :template="!!resource?.template"
      :name="resource?.name"
    />
    <DeleteResource :type="type" :id="id" />
  </div>
</template>

<style scoped>
.resource-header-action {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
</style>
