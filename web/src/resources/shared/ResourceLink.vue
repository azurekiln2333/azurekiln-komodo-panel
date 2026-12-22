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
 *
 * The lookup is a **query observer**, not a one-shot `useListItem` read: the
 * `List<Type>s` response resolves asynchronously (and may already be cached),
 * and `label` / `targetId` must update as soon as it lands. Calling
 * `useListItem` once at setup drops the `data` ref on the floor, which leaves
 * every recent link stuck on "加载中...".
 */
import { computed } from "vue";
import { RouterLink } from "vue-router";
import { CircleHelp, Monitor } from "@/ui/ak-icons";
import type { Types } from "@/api/komodo-client";
import {
  RESOURCE_TARGETS,
  usableResourcePath,
  type UsableResource,
} from "@/lib/targets";
import { useListItemQuery } from "@/lib/hooks";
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

/*
 * A query observer, created once per mount. `resourceType` is derived from the
 * `type` prop, and rows are keyed by `${type}:${id}`, so the type never changes
 * under a mounted link; a system target (`type: "System"`) creates no observer
 * at all, exactly like the previous `useListItem` call site.
 *
 * The observer is what makes the link reactive: its `data` ref fills in when
 * the batched `List<Type>s` response (or the cache) resolves, and `label` /
 * `targetId` read it. Reading `useListItem(...)` once at setup dropped that
 * ref, which is why recent links stayed stuck on "加载中...".
 */
const itemQuery =
  resourceType.value != null
    ? useListItemQuery(resourceType.value, props.id)
    : undefined;

/** The list item, resolved reactively from the shared `List<Type>s` cache. */
const item = computed(() => {
  const rows = itemQuery?.data.value as
    | Types.ResourceListItem<unknown>[]
    | undefined;
  if (!rows) return undefined;
  return rows.find((r) =>
    props.useName ? r.name === props.id : r.id === props.id,
  );
});

/** The id the resource page takes (a name resolves to its id). */
const targetId = computed(() =>
  props.useName ? (item.value?.id ?? props.id) : props.id,
);

const to = computed(() =>
  resourceType.value
    ? `/${usableResourcePath(resourceType.value)}/${targetId.value}`
    : undefined,
);

/** The list came back without this id: deleted, or not readable. */
const unresolved = computed(() => !!itemQuery?.data.value && !item.value);

const label = computed(() => {
  if (item.value) return item.value.name;
  if (!resourceType.value) return props.id;
  return unresolved.value ? t("common.unknown") : t("common.loading");
});

/** The label the template shows, also used for the tooltip. */
const title = computed(() =>
  resourceType.value ? `${resourceType.value} - ${item.value?.name ?? label.value}` : label.value,
);
</script>

<template>
  <RouterLink
    v-if="to && resourceType"
    :to="to"
    class="resource-link"
    :title="title"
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

/* A `System` target is a plain label, not a link. */
.resource-link.system-target {
  color: var(--ak-muted);
  white-space: normal;
}
</style>
