<script setup lang="ts">
/**
 * The Stack's Services tab.
 *
 * Server (Compose) mode: the services with their container state, image,
 * networks and ports, selectable for the batch execution menu.
 * Swarm mode: the Swarm services with state, runtime, image and replicas.
 *
 * Mirrors `komodo-main/ui/src/resources/stack/services.tsx`.
 */
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { usePermissions } from "@/lib/hooks";
import { stackServiceLink } from "@/lib/links";
import { DataTable, Panel, StatusBadge, type DataTableColumn, type DataTableSort } from "@/ui";
import { useStackListItem, useStackServices } from "../use-stack";
import { serviceTone } from "../StackServices";
import StackServicesExecutions from "./StackServicesExecutions.vue";
import RunStackServiceModal from "./RunStackServiceModal.vue";

const props = defineProps<{ id: string }>();

const { t } = useI18n();
const router = useRouter();

const stackItem = useStackListItem(() => props.id);
const services = useStackServices(() => props.id);
const perms = usePermissions({ type: "Stack", id: props.id });
const canExecute = computed(() => perms.value.canExecute);

const isSwarm = computed(() => !!stackItem.value?.info.swarm_id);
const stackUnknown = computed(() => stackItem.value?.info.state === Types.StackState.Unknown);

const search = ref("");
const sort = ref<DataTableSort | null>({ key: "service", desc: false });
const selection = ref<Array<string | number>>([]);
const runTarget = ref<string | undefined>(undefined);

const rows = computed(() => {
  const terms = search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const list = services.data.value ?? [];
  return list
    .filter((service) => {
      if (!terms.length) return true;
      const haystack = [
        service.service,
        service.image,
        service.container?.image,
        service.swarm_service?.Image,
        service.container?.state,
        service.swarm_service?.State,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return terms.every((term) => haystack.includes(term));
    })
    .map((service) => ({
      ...service,
      stateText: serviceState(service),
      tone: serviceTone(service, stackUnknown.value),
      imageText: service.container?.image ?? service.swarm_service?.Image?.split("@")[0],
      runtime: service.swarm_service?.Runtime,
      replicas: service.swarm_service?.Replicas,
      networkText: service.container?.networks?.join(", ") ?? service.container?.network_mode,
      portText:
        service.container?.ports
          ?.map((port) => `${port.PublicPort ?? ""}:${port.PrivatePort}/${port.Type}`)
          .join(", ") ?? "",
      rowKey: service.service,
    }));
});

function serviceState(service: Types.StackService): string {
  if (service.swarm_service?.State) return service.swarm_service.State;
  const container = service.container;
  if (container?.health === "unhealthy" && container.state === "running") {
    return t("stacks.services.runningUnhealthy");
  }
  if (container?.state) return container.state;
  return stackUnknown.value ? t("stacks.state.unknown") : t("stacks.services.down");
}

const selectedServices = computed(() =>
  (services.data.value ?? [])
    .filter((service) => selection.value.includes(service.service))
    .map((service) => service.service),
);

const columns = computed<DataTableColumn[]>(() => {
  const base: DataTableColumn[] = [
    { key: "service", label: t("stacks.services.service"), sortable: true },
    { key: "stateText", label: t("stacks.services.state"), sortable: true },
  ];
  if (isSwarm.value) {
    base.push(
      { key: "runtime", label: t("stacks.services.runtime"), sortable: true },
      { key: "imageText", label: t("stacks.services.image"), sortable: true },
      { key: "replicas", label: t("stacks.services.replicas"), sortable: true, numeric: true },
    );
  } else {
    base.push(
      { key: "imageText", label: t("stacks.services.image"), sortable: true },
      { key: "networkText", label: t("stacks.services.networks") },
      { key: "portText", label: t("stacks.services.ports") },
    );
  }
  return base;
});

/** `RunStackService` is offered per Compose service with a container. */
function canRun(row: Record<string, unknown>): boolean {
  return !isSwarm.value && !!row.container;
}

function openService(service: string) {
  void router.push(stackServiceLink(props.id, service));
}

function onRowClick(row: Record<string, unknown>) {
  const service = rowService(row);
  if (service) openService(service);
}

const total = computed(() => services.data.value?.length ?? 0);

/**
 * `ListStackServices` only answers for a Stack with a runtime (a Stack its
 * files declare but no deploy brought up lists no containers); the Stack's
 * own `services` summary in the list item is the fallback for the names.
 */
const listItemServices = computed(
  () =>
    stackItem.value?.info.services?.map((service) => ({
      service: service.service,
      image: service.image,
      latest_image: service.latest_image,
      update_available: service.update_available,
    })) ?? [],
);

const runtimeRows = computed(() => rows.value.length > 0);
const declaredRows = computed(() =>
  listItemServices.value.map((service) => ({
    ...service,
    stateText: t("stacks.services.notDeployed"),
    tone: "idle" as const,
    imageText: service.image,
    runtime: undefined,
    replicas: undefined,
    networkText: undefined,
    portText: undefined,
    rowKey: service.service,
  })),
);

/** The rows the table shows: runtime containers, else the declared services. */
const shownRows = computed(() =>
  runtimeRows.value || services.data.value === undefined
    ? rows.value
    : declaredRows.value,
);

/**
 * Row accessors for the `cell-*` slots. `DataTable` hands the slots a plain
 * `Record<string, unknown>`, and template expressions take no type casts, so
 * each field is read through one of these instead.
 */
function rowService(row: Record<string, unknown>): string {
  return String(row.service ?? "");
}

function rowKeyOf(row: Record<string, unknown>): string {
  return String(row.rowKey ?? "");
}

function rowText(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  return value === undefined || value === null ? "" : String(value);
}

function rowTone(row: Record<string, unknown>): string {
  return String(row.tone ?? "unknown");
}

function rowCanRun(row: Record<string, unknown>): boolean {
  return canRun(row);
}
</script>

<template>
  <Panel :title="t('stacks.services.title')" :subtitle="t('stacks.services.count', { count: total })">
    <template #actions>
      <div class="stack-services__toolbar">
        <StackServicesExecutions
          v-if="canExecute && !isSwarm"
          :stack-id="props.id"
          :selected="selectedServices"
        />
        <input
          v-model="search"
          class="ak-input"
          type="search"
          :placeholder="t('stacks.services.searchPlaceholder')"
          :aria-label="t('common.search')"
        />
      </div>
    </template>

    <DataTable
      :columns="columns"
      :rows="shownRows"
      :row-key="rowKeyOf"
      :sort="sort"
      :selectable="canExecute && !isSwarm"
      :selected="selection"
      :label="t('stacks.services.title')"
      :empty-title="t('stacks.services.empty')"
      :loading="services.isPending.value"
      @update:sort="sort = $event"
      @update:selected="selection = $event"
      @row-click="onRowClick"
    >
      <template #cell-stateText="{ row }">
        <StatusBadge :label="rowText(row, 'stateText')" :tone="rowTone(row) as never" />
      </template>

      <template #cell-imageText="{ row }">
        <span class="ak-mono ak-small">{{ rowText(row, 'imageText') }}</span>
      </template>

      <template #cell-networkText="{ row }">
        <span class="ak-mono ak-small">{{ rowText(row, 'networkText') }}</span>
      </template>

      <template #cell-portText="{ row }">
        <span class="ak-mono ak-small">{{ rowText(row, 'portText') }}</span>
      </template>

      <template #cell-service="{ row }">
        <span class="stack-services__service">
          <RouterLink
            :to="stackServiceLink(props.id, rowService(row))"
            class="stack-services__link"
          >
            {{ rowService(row) }}
          </RouterLink>
          <button
            v-if="canExecute && rowCanRun(row)"
            type="button"
            class="ak-btn is-sm stack-services__run"
            :title="t('stacks.runService.title')"
            @click.stop="runTarget = rowService(row)"
          >
            {{ t("stacks.runService.run") }}
          </button>
        </span>
      </template>
    </DataTable>

    <RunStackServiceModal
      v-if="runTarget"
      :stack-id="props.id"
      :service="runTarget"
      :open="true"
      @update:open="runTarget = undefined"
    />
  </Panel>
</template>

<style scoped>
.stack-services__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.stack-services__toolbar .ak-input {
  width: 200px;
}

.stack-services__link {
  color: inherit;
  font-weight: 550;
  text-decoration: none;
}

.stack-services__service {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.stack-services__run {
  height: 24px;
  padding: 0 8px;
  font-size: 11.5px;
}

.stack-services__link:hover {
  color: var(--accent);
  text-decoration: underline;
}
</style>
