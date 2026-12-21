<script setup lang="ts">
/**
 * Swarm secrets and configs: one table for both kinds (mirroring
 * `komodo-main/ui/src/resources/swarm/docker/secrets-or-configs.tsx`), with
 * the Create modal and batch `RemoveSwarm*` actions.
 */
import { computed, ref } from "vue";
import { FileCog, KeyRound, Plus, Trash2 } from "@/ui/ak-icons";
import { useRead, useExecute, usePermissions, waitForUpdate, requestErrorMessage } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { useI18n } from "@/i18n";
import { Button, ConfirmModal, StatusBadge } from "@/ui";
import SwarmResourceLink from "@/components/swarm/SwarmResourceLink.vue";
import SwarmTableSection from "@/components/swarm/SwarmTableSection.vue";
import NewSwarmSecretOrConfigModal from "@/resources/swarm/NewSwarmSecretOrConfigModal.vue";
import { fmtDateTime } from "@/lib/formatting";
import type { SwarmTableColumn } from "@/components/swarm/SwarmTable.vue";

type Kind = "Secret" | "Config";

/** What the secrets and configs tables show of a list item. */
interface Row {
  ID?: string;
  Name?: string;
  InUse?: boolean;
  CreatedAt?: string;
  UpdatedAt?: string;
  Driver?: string;
  Templating?: string;
}

const props = withDefaults(
  defineProps<{
    id: string;
    kind: Kind;
    search?: string;
    showSearch?: boolean;
  }>(),
  { search: "", showSearch: true },
);

const emit = defineEmits<{ "update:search": [value: string] }>();

const { t } = useI18n();
const selected = ref<string[]>([]);
const removeOpen = ref(false);
const removingWait = ref(false);

const secrets = useRead("ListSwarmSecrets", () => ({ swarm: props.id }), {
  refetchInterval: 10_000,
});
const configs = useRead("ListSwarmConfigs", () => ({ swarm: props.id }), {
  refetchInterval: 10_000,
});

const loading = computed(() =>
  props.kind === "Secret" ? secrets.isPending.value : configs.isPending.value,
);

const rows = computed<Row[]>(() => {
  const data = props.kind === "Secret" ? secrets.data.value : configs.data.value;
  return ((data as Row[] | undefined) ?? []).slice();
});

const filtered = computed(() => {
  const terms = props.search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return rows.value;
  return rows.value.filter((row) => {
    const haystack = [row.Name, row.ID, row.Driver, row.Templating]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
});

const perms = usePermissions({ type: "Swarm", id: props.id });
const canExecute = computed(() => perms.value.canExecute);
const { mutateAsync: removeSecrets, isPending: removingSecrets } = useExecute("RemoveSwarmSecrets");
const { mutateAsync: removeConfigs, isPending: removingConfigs } = useExecute("RemoveSwarmConfigs");

const removing = computed(() =>
  props.kind === "Secret" ? removingSecrets.value : removingConfigs.value,
);

const selectionLabel = computed(() => selected.value.join(", "));
const noun = computed(() => t(`swarm.type.${props.kind.toLowerCase()}`));

async function onRemoveSelected() {
  if (!selected.value.length) return;
  let update: unknown;
  try {
    update =
      props.kind === "Secret"
        ? await removeSecrets({ swarm: props.id, secrets: selected.value })
        : await removeConfigs({ swarm: props.id, configs: selected.value });
  } catch {
    return;
  }
  removingWait.value = true;
  try {
    const done = await waitForUpdate(update as never);
    if (done.success) {
      toast(t("swarm.remove.succeeded", { type: noun.value }), "success");
      selected.value = [];
      removeOpen.value = false;
    } else {
      toast(t("swarm.remove.failed", { type: noun.value }), "error");
    }
  } catch (e) {
    toast(t("swarm.remove.followFailed", { error: requestErrorMessage(e) }), "error");
  } finally {
    removingWait.value = false;
  }
}

const columns = computed<SwarmTableColumn<Row>[]>(() => {
  const base: SwarmTableColumn<Row>[] = [
    {
      key: "Name",
      header: t("resources.common.name"),
      sortable: true,
      sortValue: (row) => row.Name ?? "",
    },
    { key: "ID", header: t("swarm.table.id"), sortable: true, sortValue: (row) => row.ID ?? "" },
  ];
  if (props.kind === "Secret") {
    base.push(
      {
        key: "Driver",
        header: t("swarm.table.driver"),
        sortable: true,
        sortValue: (row) => row.Driver ?? "",
      },
      {
        key: "Templating",
        header: t("swarm.table.templating"),
        sortable: true,
        sortValue: (row) => row.Templating ?? "",
      },
    );
  }
  base.push(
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
  );
  return base;
});

const title = computed(() =>
  props.kind === "Secret" ? t("swarm.tabs.secrets") : t("swarm.tabs.configs"),
);
const addLabel = computed(() =>
  props.kind === "Secret" ? t("swarm.secrets.create") : t("swarm.configs.create"),
);
const rowKey = (row: Row) => row.ID ?? row.Name ?? "";
</script>

<template>
  <SwarmTableSection
    :title="title"
    :count="rows.length"
    :columns="columns"
    :rows="filtered"
    :row-key="rowKey"
    :search="search"
    :show-search="showSearch"
    selectable
    :selection="selected"
    :loading="loading"
    :empty-text="kind === 'Secret' ? t('swarm.noSecrets') : t('swarm.noConfigs')"
    @update:search="emit('update:search', $event)"
    @update:selection="selected = $event"
  >
    <template #icon>
      <KeyRound v-if="kind === 'Secret'" :size="16" />
      <FileCog v-else :size="16" />
    </template>

    <template #actions>
      <NewSwarmSecretOrConfigModal
        :kind="kind"
        :swarm-id="id"
        :disabled="!canExecute"
        :trigger-label="addLabel"
      >
        <Plus :size="15" />
        {{ addLabel }}
      </NewSwarmSecretOrConfigModal>
      <ConfirmModal
        v-model:open="removeOpen"
        :title="t('swarm.remove.confirmTitle', { type: noun, name: selectionLabel })"
        :confirm-label="t('common.remove')"
        :confirm-text="selectionLabel"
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
      <SwarmResourceLink :type="kind" :swarm-id="id" :resource-id="row.Name" :name="row.Name">
        <template v-if="row.InUse === false" #extra>
          <StatusBadge :label="t('swarm.unused')" tone="error" />
        </template>
      </SwarmResourceLink>
    </template>
    <template #cell-ID="{ row }">
      <span class="ak-mono ak-muted">{{ row.ID ?? t("common.unknown") }}</span>
    </template>
    <template #cell-Driver="{ row }">
      <span v-if="row.Driver">{{ row.Driver }}</span>
      <span v-else class="ak-muted">{{ t("common.none") }}</span>
    </template>
    <template #cell-Templating="{ row }">
      <span v-if="row.Templating">{{ row.Templating }}</span>
      <span v-else class="ak-muted">{{ t("common.none") }}</span>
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
