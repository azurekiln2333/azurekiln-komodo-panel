<script setup lang="ts">
import { computed, ref } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { useRead, useWrite, useInvalidate } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { DataTable, SearchInput, SectionCard, Switch } from "@/ui";
import LevelSelector from "./LevelSelector.vue";
import SpecificPermissionSelector from "./SpecificPermissionSelector.vue";
import { filterBySplit, levelSortingFn } from "./utils";

const props = defineProps<{ userTarget: Types.UserTarget }>();
const { t } = useI18n();
const invalidate = useInvalidate();
const search = ref("");
const showAll = ref(false);

const { data: user, isPending: userPending } = useRead(
  "FindUser",
  { user: props.userTarget.id },
  { enabled: props.userTarget.type === "User" },
);
const { data: group, isPending: groupPending } = useRead(
  "GetUserGroup",
  { user_group: props.userTarget.id },
  { enabled: props.userTarget.type === "UserGroup" },
);

const update = useWrite("UpdatePermissionOnResourceType", {
  onSuccess: () => {
    toast(t("permissions.updated"), "success");
    if (props.userTarget.type === "User") invalidate(["FindUser", { user: props.userTarget.id }], ["ListUsers"]);
    else invalidate(["GetUserGroup", { user_group: props.userTarget.id }], ["ListUserGroups"]);
  },
});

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

const all = computed<
  Record<string, Types.PermissionLevelAndSpecifics | Types.PermissionLevel> | undefined
>(() =>
  props.userTarget.type === "User"
    ? (user.value?.all as Record<
        string,
        Types.PermissionLevelAndSpecifics | Types.PermissionLevel
      > | undefined)
    : (group.value?.all as Record<
        string,
        Types.PermissionLevelAndSpecifics | Types.PermissionLevel
      > | undefined),
);

interface PermissionRow {
  type: string;
  level: Types.PermissionLevel;
  specific: Types.SpecificPermission[];
}

function rowOf(row: Record<string, unknown>): PermissionRow {
  return row as unknown as PermissionRow;
}

const rows = computed<PermissionRow[]>(() => {
  const source = all.value;
  return RESOURCE_TYPES.map((type) => {
    const permission = source?.[type] ?? Types.PermissionLevel.None;
    const level = typeof permission === "string" ? permission : permission.level;
    const specific = typeof permission === "string" ? [] : (permission.specific ?? []);
    return { type, level, specific };
  })
    .filter((item) => showAll.value || item.level !== Types.PermissionLevel.None || item.specific.length !== 0)
    .filter((item) => filterBySplit([item], search.value, (i) => i.type).length > 0)
    .sort((a, b) => levelSortingFn(b.level, a.level));
});

const columns = computed(() => [
  { key: "type", label: t("permissions.resourceType") },
  { key: "level", label: t("permissions.level") },
  { key: "specific", label: t("permissions.specific") },
]);

const tableRows = computed(
  () => rows.value as unknown as Record<string, unknown>[],
);

function setLevel(type: string, level: Types.PermissionLevel, specific: Types.SpecificPermission[]) {
  update.mutate({
    user_target: props.userTarget,
    resource_type: type as Types.ResourceTarget["type"],
    permission: { level, specific },
  });
}

const pending = computed(() => (props.userTarget.type === "User" ? userPending.value : groupPending.value));
const error = computed(() => {
  if (props.userTarget.type === "User") return user.value ? undefined : t("permissions.noUser");
  return group.value ? undefined : t("permissions.noGroup");
});
</script>

<template>
  <SectionCard :title="t('permissions.baseTitle')">
    <div class="settings-toolbar">
      <SearchInput v-model="search" :placeholder="t('common.search')" />
      <label class="inline-switch">
        <Switch v-model="showAll" />
        <span>{{ t("permissions.showAll") }}</span>
      </label>
    </div>
    <div v-if="error" class="ak-alert is-danger">{{ error }}</div>
    <div v-else-if="pending" class="ak-muted">{{ t("common.loading") }}…</div>
    <DataTable v-else :rows="tableRows" :columns="columns" row-key="type" :empty-text="t('common.empty')">
      <template #cell-type="{ row }">{{ row.type }}</template>
      <template #cell-level="{ row }">
        <LevelSelector :level="rowOf(row).level" @change="(level: Types.PermissionLevel) => setLevel(String(row.type), level, rowOf(row).specific)" />
      </template>
      <template #cell-specific="{ row }">
        <SpecificPermissionSelector
          :type="String(row.type)"
          :specific="rowOf(row).specific"
          @change="(specific: Types.SpecificPermission[]) => setLevel(String(row.type), rowOf(row).level, specific)"
        />
      </template>
    </DataTable>
  </SectionCard>
</template>

<style scoped>
.settings-toolbar { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; min-width: 0; }
.inline-switch { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: var(--text-2); }
</style>
