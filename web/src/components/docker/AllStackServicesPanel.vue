<script setup lang="ts">
/**
 * Every Stack service across the cluster (`ListAllStackServices`).
 *
 * The Containers page's second segment: the same operator question ("what
 * is running right now, and where?") answered for Compose / Swarm stack
 * services instead of bare containers. Each row links straight to
 * `/stacks/:id/service/:service`.
 *
 * Core paginates by `page` + `limit` and filters by stack names, tags, name
 * terms and service state, so the table drives those params and keeps the
 * previous page on screen while the next one loads.
 */
import { computed, ref, watch } from "vue";
import { RouterLink } from "vue-router";
import { Types } from "@/api/komodo-client";
import {
  DataTable,
  ListPagination,
  SearchInput,
  StatusBadge,
  type DataTableColumn,
} from "@/ui";
import { useRead, useDebouncedTermSearch, useTagsFilter } from "@/lib/hooks";
import { tf } from "@/lib/i18n-fallback";
import { useI18n } from "@/i18n";
import { stackServiceLink } from "@/lib/links";
import { serviceTone } from "@/resources/stack/StackServices";
import TagsFilter from "@/components/common/TagsFilter.vue";

const { t } = useI18n();

/** Core's `default_pagination_limit`. */
const PAGE_SIZE = 50;

const page = ref(0);
const stackFilter = ref<string[]>([]);

const { search, setSearch, terms } = useDebouncedTermSearch({
  onUpdate: () => {
    page.value = 0;
  },
});

const tags = useTagsFilter();
/** Template helper: `tags` unwraps to a plain array there, so bind this. */
function setTagFilter(next: string[]) {
  tags.setTags(next);
}

watch(
  () => [[...tags.value], [...stackFilter.value]],
  () => {
    page.value = 0;
  },
);

const params = computed(() => ({
  terms: terms.value.length ? terms.value : undefined,
  stacks: stackFilter.value.length ? stackFilter.value : undefined,
  tags: tags.value.length ? tags.value : undefined,
  page: page.value,
  limit: PAGE_SIZE,
}));

const { data, isPending, isFetching, error, refetch } = useRead(
  "ListAllStackServices",
  params,
  { refetchInterval: 15_000, placeholderData: "keepPrevious" },
);

const services = computed<Types.StackService[]>(() => data.value ?? []);
const rows = computed(
  () => services.value as unknown as Record<string, unknown>[],
);

const hasNextPage = computed(() => services.value.length >= PAGE_SIZE);

const errorText = computed(() =>
  error.value
    ? tf("stackServices.failed", "Failed to load stack services.")
    : undefined,
);

const columns = computed<DataTableColumn[]>(() => [
  { key: "service", label: tf("stackServices.service", "Service") },
  { key: "stack_name", label: tf("stackServices.stack", "Stack") },
  { key: "state", label: tf("stackServices.state", "State"), width: "150px" },
  { key: "mode", label: tf("stackServices.mode", "Mode"), width: "110px" },
  { key: "image", label: tf("stackServices.image", "Image") },
  { key: "open", label: "" },
]);

/** Whether a service is Swarm based (has a Swarm service record). */
function isSwarm(service: Types.StackService) {
  return !!service.swarm_service;
}

function stateLabel(service: Types.StackService): string {
  if (service.state) return service.state;
  return service.swarm_service?.State ?? service.container?.state ?? "—";
}

function tone(service: Types.StackService) {
  // A Stack we never deployed lists services without a state.
  return serviceTone(
    {
      container: service.container
        ? { state: service.container.state, health: service.container.health }
        : undefined,
      swarm_service: service.swarm_service
        ? { State: service.swarm_service.State }
        : undefined,
    },
    service.state === Types.StackServiceState.Unknown,
  );
}

function stackIdOf(service: Types.StackService): string {
  return service.stack_id;
}
</script>

<template>
  <div class="stack-services">
    <div class="toolbar">
      <SearchInput
        :model-value="search"
        :placeholder="t('common.searchPlaceholder')"
        @update:model-value="setSearch"
      />
      <TagsFilter :model-value="tags" @update:model-value="setTagFilter" />
      <span class="toolbar-spacer" />
      <button
        v-if="isFetching"
        class="ak-btn is-sm is-ghost"
        type="button"
        disabled
      >
        {{ t("common.refreshing") }}
      </button>
      <button class="ak-btn is-sm is-ghost" type="button" @click="refetch">
        {{ t("common.refresh") }}
      </button>
      <ListPagination
        :page="page"
        :page-size="PAGE_SIZE"
        :has-next-page="hasNextPage"
        @update:page="page = $event"
      />
    </div>

    <p v-if="errorText" class="ak-alert is-danger" role="alert">{{ errorText }}</p>

    <DataTable
      :columns="columns"
      :rows="rows"
      :loading="isPending"
      :row-key="(row) => `${(row as unknown as Types.StackService).stack_id}/${(row as unknown as Types.StackService).service}`"
      :empty-title="tf('stackServices.empty', 'No stack services found.')"
    >
      <template #cell-service="{ row }">
        <RouterLink
          class="stack-service-link"
          :to="stackServiceLink(stackIdOf(row as unknown as Types.StackService), (row as unknown as Types.StackService).service)"
        >
          {{ (row as unknown as Types.StackService).service }}
        </RouterLink>
      </template>

      <template #cell-stack_name="{ row }">
        <RouterLink
          v-if="stackIdOf(row as unknown as Types.StackService)"
          class="stack-link"
          :to="`/stacks/${(row as unknown as Types.StackService).stack_id}`"
        >
          {{ (row as unknown as Types.StackService).stack_name ?? (row as unknown as Types.StackService).stack_id }}
        </RouterLink>
        <span v-else class="ak-muted">—</span>
      </template>

      <template #cell-state="{ row }">
        <StatusBadge
          :label="stateLabel(row as unknown as Types.StackService)"
          :tone="tone(row as unknown as Types.StackService)"
        />
      </template>

      <template #cell-mode="{ row }">
        <span class="ak-badge is-sm">
          {{
            isSwarm(row as unknown as Types.StackService)
              ? tf("stackServices.modeSwarm", "Swarm")
              : tf("stackServices.modeServer", "Server")
          }}
        </span>
      </template>

      <template #cell-image="{ row }">
        <span class="ak-mono ak-small docker-image">
          {{ (row as unknown as Types.StackService).image || "—" }}
        </span>
      </template>

      <template #cell-open="{ row }">
        <!-- Link-styled: the shared `.ak-btn` frame is not wanted here. -->
        <RouterLink
          class="ak-link"
          :to="stackServiceLink(stackIdOf(row as unknown as Types.StackService), (row as unknown as Types.StackService).service)"
        >
          {{ tf("stackServices.open", "Open service") }}
        </RouterLink>
      </template>
    </DataTable>
  </div>
</template>

<style scoped>
.stack-services {
  display: grid;
  gap: 10px;
  min-width: 0;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.toolbar-spacer {
  flex: 1 1 auto;
}

.stack-service-link,
.stack-link {
  color: var(--accent);
  text-decoration: none;
  font-weight: 500;
}

/* Long `registry/org/image:tag` strings must wrap, not widen the table. */
.docker-image {
  display: inline-block;
  max-width: 100%;
  overflow-wrap: anywhere;
}

.stack-service-link:hover,
.stack-link:hover {
  text-decoration: underline;
}
</style>
