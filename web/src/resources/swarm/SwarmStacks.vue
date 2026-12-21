<script setup lang="ts">
/**
 * The Swarm Stack table (`ListSwarmStacks`), with row selection and the batch
 * `RemoveSwarmStacks` execution.
 *
 * Mirrors `komodo-main/ui/src/resources/swarm/docker/stacks.tsx` plus the
 * `RemoveSwarmStacks` batch capability noted in the panel brief.
 */
import { computed, ref } from "vue";
import { Boxes, Trash2 } from "@/ui/ak-icons";
import type { SwarmStackListItem } from "@/api/komodo-client/types";
import { useRead, useExecute, usePermissions, waitForUpdate, requestErrorMessage } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { useI18n } from "@/i18n";
import { Button, ConfirmModal, StatusBadge } from "@/ui";
import SwarmResourceLink from "@/components/swarm/SwarmResourceLink.vue";
import SwarmTableSection from "@/components/swarm/SwarmTableSection.vue";
import { swarmStateIntention } from "@/components/swarm/color";
import { intentionTone } from "@/components/swarm/tone";
import type { SwarmTableColumn } from "@/components/swarm/SwarmTable.vue";

const props = withDefaults(
  defineProps<{
    id: string;
    title?: string;
    search?: string;
    showSearch?: boolean;
  }>(),
  { title: undefined, search: "", showSearch: true },
);

const emit = defineEmits<{ "update:search": [value: string] }>();

const { t } = useI18n();
const selected = ref<string[]>([]);
const removeOpen = ref(false);
const removingWait = ref(false);

const stacks = useRead("ListSwarmStacks", () => ({ swarm: props.id }), {
  refetchInterval: 10_000,
});
const perms = usePermissions({ type: "Swarm", id: props.id });
const canExecute = computed(() => perms.value.canExecute);

const rows = computed(() => stacks.data.value ?? []);

const filtered = computed(() => {
  const terms = props.search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return rows.value;
  return rows.value.filter((stack) => {
    const haystack = [stack.Name, stack.Orchestrator, stack.Namespace, stack.State]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
});

const { mutateAsync: removeStacks, isPending: removing } = useExecute("RemoveSwarmStacks");

async function onRemoveSelected() {
  if (!selected.value.length) return;
  let update;
  try {
    update = await removeStacks({ swarm: props.id, stacks: selected.value, detach: false });
  } catch {
    return;
  }
  removingWait.value = true;
  try {
    const done = await waitForUpdate(update);
    if (done.success) {
      toast(t("swarm.remove.succeeded", { type: t("swarm.type.stack") }), "success");
      selected.value = [];
      removeOpen.value = false;
    } else {
      toast(t("swarm.remove.failed", { type: t("swarm.type.stack") }), "error");
    }
  } catch (e) {
    toast(t("swarm.remove.followFailed", { error: requestErrorMessage(e) }), "error");
  } finally {
    removingWait.value = false;
  }
}

const columns = computed<SwarmTableColumn<SwarmStackListItem>[]>(() => [
  {
    key: "Name",
    header: t("resources.common.name"),
    sortable: true,
    sortValue: (row) => row.Name ?? "",
  },
  {
    key: "State",
    header: t("swarm.table.state"),
    sortable: true,
    sortValue: (row) => row.State ?? "",
  },
  {
    key: "Services",
    header: t("swarm.table.services"),
    sortable: true,
    sortValue: (row) => row.Services ?? "",
  },
  {
    key: "Orchestrator",
    header: t("swarm.table.orchestrator"),
    sortable: true,
    sortValue: (row) => row.Orchestrator ?? "",
  },
  {
    key: "Namespace",
    header: t("swarm.table.namespace"),
    sortable: true,
    sortValue: (row) => row.Namespace ?? "",
  },
]);

const stackKey = (row: SwarmStackListItem) => row.Name ?? "";
</script>

<template>
  <SwarmTableSection
    :title="title ?? t('swarm.tabs.stacks')"
    :count="rows.length"
    :columns="columns"
    :rows="filtered"
    :row-key="stackKey"
    :search="search"
    :show-search="showSearch"
    selectable
    :selection="selected"
    :loading="stacks.isPending.value"
    :empty-text="t('swarm.noStacks')"
    @update:search="emit('update:search', $event)"
    @update:selection="selected = $event"
  >
    <template #icon><Boxes :size="16" /></template>

    <template #actions>
      <ConfirmModal
        v-model:open="removeOpen"
        :title="t('swarm.remove.confirmTitle', { type: t('swarm.type.stack'), name: selected.join(', ') })"
        :confirm-label="t('common.remove')"
        :confirm-text="selected.join(', ')"
        danger
        :disabled="!selected.length || !canExecute"
        :loading="removing || removingWait"
        @confirm="onRemoveSelected"
      >
        <template #trigger>
          <Button variant="danger" size="sm" :disabled="!selected.length || !canExecute">
            <Trash2 :size="15" />
            {{ t("common.remove") }} ({{ selected.length }})
          </Button>
        </template>
        <p>{{ t("swarm.remove.selectedDescription", { count: selected.length }) }}</p>
      </ConfirmModal>
    </template>

    <template #cell-Name="{ row }">
      <SwarmResourceLink type="Stack" :swarm-id="id" :resource-id="row.Name" :name="row.Name" />
    </template>
    <template #cell-State="{ row }">
      <StatusBadge :label="row.State ?? t('common.unknown')" :tone="intentionTone(swarmStateIntention(row.State))" />
    </template>
    <template #cell-Orchestrator="{ row }">
      <span class="ak-muted">{{ row.Orchestrator ?? t("common.none") }}</span>
    </template>
    <template #cell-Namespace="{ row }">
      <span class="ak-muted">{{ row.Namespace ?? t("common.none") }}</span>
    </template>
  </SwarmTableSection>
</template>

<style scoped>
.ak-muted {
  color: var(--muted);
}
</style>
