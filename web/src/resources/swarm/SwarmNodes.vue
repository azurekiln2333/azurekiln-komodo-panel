<script setup lang="ts">
/**
 * Swarm Nodes table: `ListSwarmNodes` with row selection, the update node
 * modal (`UpdateSwarmNode`), batch `RemoveSwarmNodes`, and the Join Commands
 * action.
 *
 * Mirrors `komodo-main/ui/src/resources/swarm/docker/nodes/index.tsx` plus the
 * `RemoveSwarmNodes` batch capability noted in the panel brief.
 */
import { computed, ref } from "vue";
import { ListTodo, Trash2, UserPlus } from "@/ui/ak-icons";
import { Types } from "@/api/komodo-client";
import type { SwarmNodeListItem } from "@/api/komodo-client/types";
import { useRead, useExecute, usePermissions, waitForUpdate, requestErrorMessage } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { useI18n } from "@/i18n";
import { Button, ConfirmModal, Modal, StatusBadge } from "@/ui";
import SwarmResourceLink from "@/components/swarm/SwarmResourceLink.vue";
import SwarmTableSection from "@/components/swarm/SwarmTableSection.vue";
import JoinSwarmCommands from "@/components/swarm/JoinSwarmCommands.vue";
import UpdateSwarmNodeModal from "@/resources/swarm/UpdateSwarmNodeModal.vue";
import {
  swarmNodeAvailabilityIntention,
  swarmNodeRoleIntention,
  swarmNodeStateIntention,
} from "@/components/swarm/color";
import { intentionTone } from "@/components/swarm/tone";
import { swarmNodeKey, swarmNodeLabelPairs, swarmNodeLabels } from "@/components/swarm/swarm-nodes";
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

const nodes = useRead("ListSwarmNodes", () => ({ swarm: props.id }), {
  refetchInterval: 10_000,
});
const perms = usePermissions({
  type: "Swarm",
  id: props.id,
});
const canExecute = computed(() => perms.value.canExecute);
const specificInspect = computed(() => perms.value.specificInspect);
const level = computed(() => perms.value.level);

const selected = ref<string[]>([]);
const removeModalOpen = ref(false);
const removingWait = ref(false);
const joinModalOpen = ref(false);

const rows = computed(() => nodes.data.value ?? []);

const filtered = computed(() => {
  const terms = props.search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return rows.value;
  return rows.value.filter((node) => {
    const haystack = [node.Name, node.Hostname, node.ID, node.Role, node.State]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
});

const selectedLabels = computed(() => swarmNodeLabels(rows.value, selected.value));

const updateDisabled = computed(() => !selected.value.length || !canExecute.value);
const canSeeJoin = computed(
  () => level.value === Types.PermissionLevel.Write && specificInspect.value,
);

const { mutateAsync: removeNodes, isPending: removing } = useExecute("RemoveSwarmNodes");

async function onRemoveSelected() {
  if (!selected.value.length) return;
  let update;
  try {
    update = await removeNodes({ swarm: props.id, nodes: selected.value });
  } catch {
    return;
  }
  removingWait.value = true;
  try {
    const done = await waitForUpdate(update);
    if (done.success) {
      toast(t("swarm.remove.succeeded", { type: t("swarm.type.node") }), "success");
      selected.value = [];
      removeModalOpen.value = false;
    } else {
      toast(t("swarm.remove.failed", { type: t("swarm.type.node") }), "error");
    }
  } catch (e) {
    toast(t("swarm.remove.followFailed", { error: requestErrorMessage(e) }), "error");
  } finally {
    removingWait.value = false;
  }
}

const columns = computed<SwarmTableColumn<SwarmNodeListItem>[]>(() => [
  {
    key: "Hostname",
    header: t("swarm.table.hostname"),
    sortable: true,
    sortValue: (row) => row.Hostname ?? "",
  },
  { key: "ID", header: t("swarm.table.id"), sortable: true, sortValue: (row) => row.ID ?? "" },
  { key: "Role", header: t("swarm.table.role"), sortable: true, sortValue: (row) => row.Role ?? "" },
  {
    key: "State",
    header: t("swarm.table.state"),
    sortable: true,
    sortValue: (row) => row.State ?? "",
  },
  {
    key: "Availability",
    header: t("swarm.table.availability"),
    sortable: true,
    sortValue: (row) => row.Availability ?? "",
  },
  {
    key: "Labels",
    header: t("swarm.table.labels"),
    sortable: true,
    sortValue: (row) => JSON.stringify(row.Labels ?? {}),
  },
  {
    key: "UpdatedAt",
    header: t("common.updated"),
    sortable: true,
    sortValue: (row) => row.UpdatedAt ?? "",
  },
]);
</script>

<template>
  <SwarmTableSection
    :title="title ?? t('swarm.tabs.nodes')"
    :count="rows.length"
    :columns="columns"
    :rows="filtered"
    :row-key="swarmNodeKey"
    :search="search"
    :show-search="showSearch"
    selectable
    :selection="selected"
    :loading="nodes.isPending.value"
    :empty-text="t('swarm.noNodes')"
    @update:search="emit('update:search', $event)"
    @update:selection="selected = $event"
  >
    <template #icon><ListTodo :size="16" /></template>

    <template #actions>
      <Button v-if="canSeeJoin" variant="secondary" size="sm" @click="joinModalOpen = true">
        <UserPlus :size="15" />
        {{ t("swarm.join.button") }}
      </Button>
      <UpdateSwarmNodeModal
        :swarm="id"
        :nodes="selected"
        :labels="selectedLabels"
        :disabled="updateDisabled"
      />
      <ConfirmModal
        v-model:open="removeModalOpen"
        :title="t('swarm.nodes.removeTitle', { count: selected.length })"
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

    <template #cell-Hostname="{ row }">
      <SwarmResourceLink type="Node" :swarm-id="id" :resource-id="row.ID" :name="row.Hostname" />
    </template>
    <template #cell-ID="{ row }">
      <span class="ak-mono ak-muted">{{ row.ID ?? t("common.unknown") }}</span>
    </template>
    <template #cell-Role="{ row }">
      <StatusBadge :label="row.Role ?? t('common.unknown')" :tone="intentionTone(swarmNodeRoleIntention(row.Role))" />
    </template>
    <template #cell-State="{ row }">
      <StatusBadge :label="row.State ?? t('common.unknown')" :tone="intentionTone(swarmNodeStateIntention(row.State))" />
    </template>
    <template #cell-Availability="{ row }">
      <StatusBadge
        :label="row.Availability ?? t('common.unknown')"
        :tone="intentionTone(swarmNodeAvailabilityIntention(row.Availability))"
      />
    </template>
    <template #cell-Labels="{ row }">
      <span class="swarm-nodes__labels">
        <span
          v-for="[key, value] in swarmNodeLabelPairs(row.Labels).slice(0, 2)"
          :key="key"
          class="swarm-node-label"
        >{{ key }}={{ value }}</span>
        <span v-if="swarmNodeLabelPairs(row.Labels).length > 2" class="swarm-node-label">
          +{{ swarmNodeLabelPairs(row.Labels).length - 2 }}
        </span>
      </span>
    </template>
    <template #cell-UpdatedAt="{ row }">{{ fmtDateTime(row.UpdatedAt) }}</template>
  </SwarmTableSection>

  <Modal v-model:open="joinModalOpen" :title="t('swarm.join.title')" size="lg">
    <JoinSwarmCommands :id="id" />
  </Modal>
</template>

<style scoped>
.swarm-nodes__labels {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
}
.swarm-node-label {
  padding: 1px 6px;
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, monospace);
  font-size: 0.75rem;
  color: var(--text-2);
  background: var(--panel-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-4, 4px);
}
.ak-mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, monospace);
  font-size: 0.86em;
}
.ak-muted {
  color: var(--muted);
}
</style>
