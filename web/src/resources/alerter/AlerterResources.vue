<script setup lang="ts">
/**
 * Resource whitelist / blacklist editor for an Alerter (`resources` /
 * `except_resources`), a modal with one row per resource across the 11
 * resource types.
 *
 * Ported from `resources/alerter/config/resources.tsx`. Every resource
 * type that can be alerted on is listed (the 11 `ResourceTarget` types a
 * `ResourceLink` can render); `System` is not a selectable target.
 * `useAllResources` loads the 11 list queries only once the dialog opens.
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { useAllResources } from "@/lib/hooks";
import {
  Button,
  DataTable,
  Modal,
  SearchInput,
  Switch,
  type DataTableColumn,
  type DataTableSort,
} from "@/ui";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import { RESOURCE_TARGETS, type ResourceType } from "@/lib/targets";
import { Types } from "@/api/komodo-client";

const props = defineProps<{
  resources: Types.ResourceTarget[];
  disabled?: boolean;
  blacklist: boolean;
}>();
const emit = defineEmits<{ "update:resources": [Types.ResourceTarget[]] }>();

const { t } = useI18n();
const open = ref(false);
const search = ref("");
const sort = ref<DataTableSort | null>(null);

/**
 * One `List<Type>s` read per resource type. They are ordinary reactive reads,
 * so the cache shares them with the rest of the panel: every resource type
 * that can be alerted on is listed, out of the 11 `ResourceTarget` types
 * (`System` is not a resource and has no list).
 */
const lists = useAllResources(undefined, undefined, undefined, false);

/** Every resource across the 11 types, in the order the modal lists them. */
const allResources = computed(() => {
  const rows: { type: string; id: string; name: string; enabled: boolean }[] = [];
  for (const resourceType of RESOURCE_TARGETS as readonly ResourceType[]) {
    const list = lists.value[resourceType] ?? [];
    for (const resource of list) {
      if (!resource?.id) continue;
      rows.push({
        type: resourceType,
        id: resource.id,
        name: resource.name,
        enabled: props.resources.some(
          (target) => target.type === resourceType && target.id === resource.id,
        ),
      });
    }
  }
  return rows;
});

const filtered = computed(() => {
  const terms = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return allResources.value;
  return allResources.value.filter(
    (row) =>
      terms.every((term) => row.name.toLowerCase().includes(term)) ||
      terms.every((term) => row.type.toLowerCase().includes(term)),
  );
});

const columns = computed<DataTableColumn[]>(() => [
  { key: "type", label: t("Resource"), sortable: true },
  { key: "name", label: t("Target"), sortable: true },
  {
    key: "enabled",
    label: props.blacklist ? t("Blacklist") : t("Whitelist"),
    sortable: true,
  },
]);

interface AlerterResourceRow {
  type: string;
  id: string;
  name: string;
  enabled: boolean;
}

/** The DataTable slot row is a plain record; the type is recovered here. */
function rowOf(row: unknown): AlerterResourceRow {
  return row as unknown as AlerterResourceRow;
}

function rowKey(row: unknown): string {
  const resource = rowOf(row);
  return `${resource.type}:${resource.id}`;
}

function toggle(row: AlerterResourceRow) {
  if (props.disabled) return;
  if (row.enabled) {
    emit(
      "update:resources",
      props.resources.filter((target) => target.type !== row.type || target.id !== row.id),
    );
  } else {
    emit("update:resources", [
      ...props.resources,
      { type: row.type as Types.ResourceTarget["type"], id: row.id },
    ]);
  }
}
</script>

<template>
  <div class="alerter-resources ak-stack-sm">
    <label class="ak-config-item-label">
      {{ blacklist ? t("Resource Blacklist") : t("Resource Whitelist") }}
    </label>
    <div class="alerter-resources__row ak-row">
      <Button variant="default" @click="open = true">{{ t("Edit Resources") }}</Button>
      <span v-if="resources.length" class="ak-muted">
        {{
          blacklist
            ? t("Alerts blacklisted by {count} resources", { count: resources.length })
            : t("Alerts whitelisted by {count} resources", { count: resources.length })
        }}
      </span>
    </div>

    <Modal
      v-model:open="open"
      :title="blacklist ? t('Edit Blacklisted Resources') : t('Edit Whitelisted Resources')"
      wide
    >
      <SearchInput v-model="search" :placeholder="t('Search resources…')" />
      <DataTable
        :columns="columns"
        :rows="filtered as unknown as Record<string, unknown>[]"
        :row-key="rowKey"
        :sort="sort"
        :empty-title="t('No resources match.')"
        @update:sort="sort = $event"
      >
        <template #cell-type="{ row }">
          <span class="alerter-resources__type ak-nowrap">{{ rowOf(row).type }}</span>
        </template>
        <template #cell-name="{ row }">
          <ResourceLink :type="rowOf(row).type as never" :id="rowOf(row).id" />
        </template>
        <template #cell-enabled="{ row }">
          <Switch
            :model-value="rowOf(row).enabled"
            :disabled="disabled"
            @update:model-value="() => toggle(rowOf(row))"
          />
        </template>
      </DataTable>
    </Modal>
  </div>
</template>

<style scoped>
.alerter-resources {
  min-width: 0;
}

.alerter-resources__row {
  gap: 10px;
  min-width: 0;
}

.alerter-resources__type {
  color: var(--ak-muted);
  font-size: var(--ak-fs-small);
}
</style>