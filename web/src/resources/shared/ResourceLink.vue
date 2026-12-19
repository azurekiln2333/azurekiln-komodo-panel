<script lang="ts">
/**
 * The default component, also exported under its own name: the pages use
 * both `import X from` and `import { X } from`.
 */
export { default as ResourceLink } from "./ResourceLink.vue";
</script>

<script setup lang="ts">
/**
 * Link to a resource page.
 *
 * Renders the resource icon (from the per-type registry when present), its
 * name, and a template marker. A `System` target (alerts / updates) is not a
 * resource and renders as plain text; a type naming no resource renders a
 * muted label, so a stray alert can never crash the page.
 *
 * Ported from `komodo-main/ui/src/resources/link.tsx`. The list item lookup
 * runs once per mount (rows are keyed by id) and shares the batched
 * `List<Type>`s query with every other `ResourceLink` on screen.
 */
import { computed } from "vue";
import { RouterLink } from "vue-router";
import { CircleHelp, Monitor } from "lucide-vue-next";
import type { Types } from "@/api/komodo-client";
import {
  RESOURCE_TARGETS,
  usableResourcePath,
  type UsableResource,
} from "@/lib/targets";
import { useListItem } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import ResourceIcon from "./ResourceIcon.vue";
import TemplateMarker from "./TemplateMarker.vue";

const props = withDefaults(
  defineProps<{
    type: Types.ResourceTarget["type"] | string;
    id: string;
    noColor?: boolean;
    iconSize?: string | number;
    /** The id field holds the resource *name*. */
    useName?: boolean;
    /** Show the template marker (default on). */
    showTemplate?: boolean;
  }>(),
  { noColor: false, iconSize: 16, useName: false, showTemplate: true },
);

const { t } = useI18n();

const resourceType = computed<UsableResource | undefined>(() =>
  (RESOURCE_TARGETS as readonly string[]).includes(props.type)
    ? (props.type as UsableResource)
    : undefined,
);

/** The list item, resolved from the shared `List<Type>s` cache. */
const item = resourceType.value
  ? useListItem(resourceType.value, props.id, props.useName)
  : undefined;

/** The id the resource page takes (a name resolves to its id). */
const targetId = computed(() =>
  props.useName ? (item?.id ?? props.id) : props.id,
);

const to = computed(() =>
  resourceType.value
    ? `/${usableResourcePath(resourceType.value)}/${targetId.value}`
    : undefined,
);

const label = computed(
  () =>
    item?.name ??
    (resourceType.value ? t("common.loading") : props.id),
);
</script>

<template>
  <RouterLink
    v-if="to && resourceType"
    :to="to"
    class="resource-link"
    :title="`${resourceType} - ${item?.name ?? id}`"
  >
    <ResourceIcon
      :type="resourceType"
      :id="targetId"
      :size="iconSize"
      :no-color="noColor"
    />
    <span class="resource-link-name">{{ label }}</span>
    <TemplateMarker
      v-if="showTemplate && item?.template && resourceType"
      :type="resourceType"
    />
  </RouterLink>

  <span v-else-if="type === 'System'" class="resource-link system-target">
    <Monitor :size="16" />
    <span>{{ t("alerts.system") }}</span>
  </span>

  <span v-else class="resource-link missing">
    <CircleHelp :size="16" />
    <span>{{ label }}</span>
  </span>
</template>

<style scoped>
.resource-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
  color: inherit;
  text-decoration: none;
  font-weight: 500;
  white-space: nowrap;
}

.resource-link:hover .resource-link-name {
  color: var(--accent);
  text-decoration: underline;
}

.resource-link-name {
  overflow: hidden;
  text-overflow: ellipsis;
}

.resource-link.missing {
  color: var(--muted);
}
</style>
