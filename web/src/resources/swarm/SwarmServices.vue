<script setup lang="ts">
/**
 * Swarm Services list (`ListSwarmServices`) with row selection and the batch
 * `RemoveSwarmServices` execution.
 *
 * Mirrors `komodo-main/ui/src/resources/swarm/docker/services.tsx` plus the
 * `RemoveSwarmServices` batch capability noted in the panel brief.
 */
import { computed, ref } from "vue";
import { Layers, Trash2 } from "@/ui/ak-icons";
import type { SwarmServiceListItem } from "@/api/komodo-client/types";
import { useRead, useExecute, usePermissions, waitForUpdate, requestErrorMessage } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { useI18n } from "@/i18n";
import { Button, ConfirmModal, StatusBadge } from "@/ui";
import SwarmResourceLink from "@/components/swarm/SwarmResourceLink.vue";
import SwarmTableSection from "@/components/swarm/SwarmTableSection.vue";
import { swarmStateIntention } from "@/components/swarm/color";
import { intentionTone } from "@/components/swarm/tone";
import { fmtDateTime } from "@/lib/formatting";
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

const services = useRead("ListSwarmServices", () => ({ swarm: props.id }), {
  refetchInterval: 10_000,
});
const perms = usePermissions({ type: "Swarm", id: props.id });
const canExecute = computed(() => perms.value.canExecute);

const rows = computed(() => services.data.value ?? []);

const filtered = computed(() => {
  const terms = props.search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return rows.value;
  return rows.value.filter((service) => {
    const haystack = [service.Name, service.ID, service.Image, service.Stack]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
});

const { mutateAsync: removeServices, isPending: removing } = useExecute("RemoveSwarmServices");

/** `RemoveSwarmServices` takes service names or ids. */
const serviceKey = (row: SwarmServiceListItem) => row.Name ?? row.ID ?? "";

async function onRemoveSelected() {
  if (!selected.value.length) return;
  let update;
  try {
    update = await removeServices({ swarm: props.id, services: selected.value });
  } catch {
    return;
  }
  removingWait.value = true;
  try {
    const done = await waitForUpdate(update);
    if (done.success) {
      toast(t("swarm.remove.succeeded", { type: t("swarm.type.service") }), "success");
      selected.value = [];
      removeOpen.value = false;
    } else {
      toast(t("swarm.remove.failed", { type: t("swarm.type.service") }), "error");
    }
  } catch (e) {
    toast(t("swarm.remove.followFailed", { error: requestErrorMessage(e) }), "error");
  } finally {
    removingWait.value = false;
  }
}

const columns = computed<SwarmTableColumn<SwarmServiceListItem>[]>(() => [
  {
    key: "Name",
    header: t("resources.common.name"),
    sortable: true,
    sortValue: (row) => row.Name ?? "",
  },
  { key: "ID", header: t("swarm.table.id"), sortable: true, sortValue: (row) => row.ID ?? "" },
  {
    key: "State",
    header: t("swarm.table.state"),
    sortable: true,
    sortValue: (row) => row.State ?? "",
  },
  {
    key: "Image",
    header: t("resources.deployment.image"),
    sortable: true,
    sortValue: (row) => row.Image ?? "",
  },
  {
    key: "Replicas",
    header: t("swarm.table.replicas"),
    sortable: true,
    sortValue: (row) => row.Replicas ?? 0,
  },
  {
    key: "UpdatedAt",
    header: t("common.updated"),
    sortable: true,
    sortValue: (row) => row.UpdatedAt ?? "",
  },
  {
    key: "CreatedAt",
    header: t("common.created"),
    sortable: true,
    sortValue: (row) => row.CreatedAt ?? "",
  },
]);
</script>

<template>
  <SwarmTableSection
    :title="title ?? t('swarm.tabs.services')"
    :count="rows.length"
    :columns="columns"
    :rows="filtered"
    :row-key="serviceKey"
    :search="search"
    :show-search="showSearch"
    selectable
    :selection="selected"
    :loading="services.isPending.value"
    :empty-text="t('swarm.noServices')"
    @update:search="emit('update:search', $event)"
    @update:selection="selected = $event"
  >
    <template #icon><Layers :size="16" /></template>

    <template #actions>
      <ConfirmModal
        v-model:open="removeOpen"
        :title="t('swarm.remove.confirmTitle', { type: t('swarm.type.service'), name: selected.join(', ') })"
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
      <SwarmResourceLink type="Service" :swarm-id="id" :resource-id="row.Name" :name="row.Name" />
    </template>
    <template #cell-ID="{ row }">
      <span class="ak-mono ak-muted">{{ row.ID ?? t("common.unknown") }}</span>
    </template>
    <template #cell-State="{ row }">
      <StatusBadge :label="row.State ?? t('common.unknown')" :tone="intentionTone(swarmStateIntention(row.State))" />
    </template>
    <template #cell-Image="{ row }">
      <span class="ak-mono ak-muted">{{ row.Image ?? t("common.unknown") }}</span>
    </template>
    <template #cell-Replicas="{ row }">
      <span class="ak-mono">{{ row.RunningTasks ?? 0 }}/{{ row.Replicas ?? 0 }}</span>
    </template>
    <template #cell-UpdatedAt="{ row }">{{ fmtDateTime(row.UpdatedAt) }}</template>
    <template #cell-CreatedAt="{ row }">{{ fmtDateTime(row.CreatedAt) }}</template>
  </SwarmTableSection>
</template>

<style scoped>
.ak-mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, monospace);
  font-size: 0.86em;
}
.ak-muted {
  color: var(--muted);
}
</style>
