<script setup lang="ts">
import { computed, ref } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { useRead, useWrite, useInvalidate, useDebouncedTermSearch } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { DataTable, SearchInput, SectionCard, Switch } from "@/ui";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import LevelSelector from "./LevelSelector.vue";
import SpecificPermissionSelector from "./SpecificPermissionSelector.vue";
import { levelSortingFn } from "./utils";

const props = defineProps<{ userTarget: Types.UserTarget }>();
const { t } = useI18n();
const invalidate = useInvalidate();
const { search } = useDebouncedTermSearch();
const showAll = ref(false);
const resourceType = ref<string>("");

const RESOURCE_TYPES: Types.ResourceTarget["type"][] = [
  "Server",
  "Swarm",
  "Stack",
  "Deployment",
  "Build",
  "Repo",
  "Procedure",
  "Action",
  "Builder",
  "Alerter",
  "ResourceSync",
];

// The specific permissions of this user target on individual resources.
const allPermissions = useRead("ListUserTargetPermissions", { user_target: props.userTarget }).data;

// Every permission record Core knows about for this user (ListPermissions),
// used to fill in the names of targets not present in the list response.
const listedPermissions = useRead("ListPermissions", {}).data;

const update = useWrite("UpdatePermissionOnTarget", {
  onSuccess: () => {
    invalidate(["ListUserTargetPermissions"], ["ListPermissions"]);
    toast(t("permissions.updated"), "success");
  },
});

const rows = computed(() => {
  const merged = new Map<string, Types.Permission>();
  for (const permission of listedPermissions.value ?? []) {
    if (
      permission.user_target?.type === props.userTarget.type &&
      permission.user_target?.id === props.userTarget.id
    ) {
      merged.set(`${permission.resource_target.type}:${permission.resource_target.id}`, permission);
    }
  }
  for (const permission of allPermissions.value ?? []) {
    merged.set(`${permission.resource_target.type}:${permission.resource_target.id}`, permission);
  }
  const terms = search.value.toLowerCase().split(" ").filter(Boolean);
  return [...merged.values()]
    .filter((p) => showAll.value || p.level !== Types.PermissionLevel.None)
    .filter((p) =>
      resourceType.value === "" ? true : p.resource_target.type === resourceType.value,
    )
    .filter((p) => {
      if (terms.length === 0) return true;
      const haystack = `${p.resource_target.type} ${p.resource_target.id}`.toLowerCase();
      return terms.every((term) => haystack.includes(term));
    })
    .sort((a, b) => levelSortingFn(b.level, a.level));
});

const columns = computed(() => [
  { key: "resource", label: t("permissions.resource") },
  { key: "target", label: t("permissions.target") },
  { key: "level", label: t("permissions.level") },
  { key: "specific", label: t("permissions.specific") },
]);

const tableRows = computed(
  () => rows.value as unknown as Record<string, unknown>[],
);

function permissionOf(row: Record<string, unknown>): Types.Permission {
  return row as unknown as Types.Permission;
}

function setLevel(permission: Types.Permission, level: Types.PermissionLevel) {
  update.mutate({
    user_target: props.userTarget,
    resource_target: permission.resource_target,
    permission: { level, specific: permission.specific ?? [] },
  });
}
function setSpecific(permission: Types.Permission, specific: Types.SpecificPermission[]) {
  update.mutate({
    user_target: props.userTarget,
    resource_target: permission.resource_target,
    permission: { level: permission.level ?? Types.PermissionLevel.None, specific },
  });
}
</script>

<template>
  <SectionCard :title="t('permissions.specificTitle')">
    <div class="settings-toolbar">
      <SearchInput v-model="search" :placeholder="t('common.search')" />
      <select v-model="resourceType" class="ak-select">
        <option value="">{{ t("permissions.allResourceTypes") }}</option>
        <option v-for="type in RESOURCE_TYPES" :key="type" :value="type">{{ type }}</option>
      </select>
      <label class="inline-switch">
        <Switch v-model="showAll" />
        <span>{{ t("permissions.showAll") }}</span>
      </label>
    </div>
    <DataTable
      :rows="tableRows"
      :columns="columns"
      row-key="resource_target"
      :empty-text="t('common.empty')"
    >
      <template #cell-resource="{ row }">{{ permissionOf(row).resource_target.type }}</template>
      <template #cell-target="{ row }">
        <ResourceLink
          :type="permissionOf(row).resource_target.type"
          :id="permissionOf(row).resource_target.id"
        />
      </template>
      <template #cell-level="{ row }">
        <LevelSelector
          :level="permissionOf(row).level"
          @change="(level: Types.PermissionLevel) => setLevel(permissionOf(row), level)"
        />
      </template>
      <template #cell-specific="{ row }">
        <SpecificPermissionSelector
          :type="permissionOf(row).resource_target.type"
          :specific="permissionOf(row).specific ?? []"
          @change="(specific: Types.SpecificPermission[]) => setSpecific(permissionOf(row), specific)"
        />
      </template>
    </DataTable>
  </SectionCard>
</template>

<style scoped>
.settings-toolbar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; min-width: 0; }
.inline-switch { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: var(--text-2); }
</style>
