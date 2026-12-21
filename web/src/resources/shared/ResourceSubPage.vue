<script lang="ts">
/**
 * The default component, also exported under its own name: the pages use
 * both `import X from` and `import { X } from`.
 */
export { default as ResourceSubPage } from "./ResourceSubPage.vue";
</script>

<script setup lang="ts">
/**
 * The page scaffold of a resource *sub*-page (a Stack service, a Swarm node,
 * a container): a header linking back to its parent resource, plus the
 * parent's description and executions.
 *
 * Ported from `komodo-main/ui/src/resources/sub-page.tsx`.
 */
import { computed } from "vue";
import { useRouter } from "vue-router";
import type { Types } from "@/api/komodo-client";
import type { UsableResource } from "@/lib/targets";
import { usableResourcePath } from "@/lib/targets";
import { useListItem, usePermissions } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { Button, EntityHeader, EntityPage } from "@/ui";
import ResourceLink from "./ResourceLink.vue";
import ResourceDescription from "./ResourceDescription.vue";
import ResourceTags from "./ResourceTags.vue";

const props = withDefaults(
  defineProps<{
    /** The resource the page belongs to. */
    parentType: UsableResource;
    parentId: string;
    /** The page's own title. */
    title: string;
    subtitle?: string;
    /** What this page is (Service, Node, Container, …). */
    entityTypeName?: string;
    /** Hide the parent's description and tags (a bare sub-page). */
    bare?: boolean;
    /** The parent's full description (from `Get<Type>`). */
    description?: string;
  }>(),
  { bare: false },
);

const { t } = useI18n();
const router = useRouter();

const parent = computed<Types.ResourceListItem<unknown> | undefined>(() =>
  useListItem(props.parentType, props.parentId),
);

const permissions = usePermissions({
  type: props.parentType,
  id: props.parentId,
});
const canExecute = computed(() => permissions.value.canExecute);

const parentPath = computed(
  () => `/${usableResourcePath(props.parentType)}/${props.parentId}`,
);

const parentName = computed(() => parent.value?.name ?? t("common.unknown"));

function back() {
  void router.push(parentPath.value);
}
</script>

<template>
  <EntityPage>
    <template #header>
      <div class="resource-sub-page-head">
        <Button size="sm" variant="ghost" @click="back">
          {{ t("common.back") }}
        </Button>

        <EntityHeader :title="title" :subtitle="subtitle" :level="2">
          <template #eyebrow>
            <span v-if="entityTypeName" class="resource-sub-page-kind">
              {{ entityTypeName }}
            </span>
          </template>
          <template #actions>
            <slot name="actions" />
          </template>
        </EntityHeader>

        <div class="resource-sub-page-parent">
          <span class="ak-small ak-muted">{{ parentName }}</span>
          <ResourceLink :type="parentType" :id="parentId" />
        </div>

        <slot name="info" />
      </div>
    </template>

    <slot name="tabs" />

    <template v-if="!bare">
      <ResourceDescription
        :type="parentType"
        :id="parentId"
        :description="description"
      />
      <ResourceTags
        :type="parentType"
        :id="parentId"
        :tags="parent?.tags ?? []"
        :disabled="true"
      />
    </template>

    <slot v-if="canExecute" name="executions" />

    <slot />
  </EntityPage>
</template>

<style scoped>
.resource-sub-page-head {
  display: grid;
  gap: 10px;
  min-width: 0;
}

.resource-sub-page-kind {
  color: var(--muted);
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.resource-sub-page-parent {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
</style>
