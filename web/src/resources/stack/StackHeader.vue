<script setup lang="ts">
/**
 * The Stack resource page header: name (inline rename), state badge, and the
 * cluster of execution buttons that fit the Stack's current state.
 *
 * Mirrors `StackComponents.ResourcePageHeader` + `Executions` in
 * `komodo-main/ui/src/resources/stack/index.tsx`: every execution button
 * decides for itself whether it applies (see `executions/index.ts`), so the
 * header lists them all and the inapplicable ones render nothing.
 */
import { computed } from "vue";
import { RouterLink } from "vue-router";
import { Layers } from "@/ui/ak-icons";
import { useI18n } from "@/i18n";
import { usePermissions, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { EntityHeader } from "@/ui";
import { useFullStack, useStackListItem } from "./use-stack";
import StackStateBadge from "./StackState.vue";
import {
  DeployStack,
  DeployStackIfChanged,
  PullStack,
  StartStopStack,
  PauseUnpauseStack,
  RestartStack,
  DestroyStack,
  CheckStackForUpdate,
  RefreshStackCache,
} from "./executions";

const props = defineProps<{ id: string }>();

const { t } = useI18n();

const stackItem = useStackListItem(() => props.id);
const full = useFullStack(() => props.id);
const perms = usePermissions({ type: "Stack", id: props.id });

const name = computed(
  () => stackItem.value?.name ?? full.value?.name ?? props.id,
);
/** `renamable` takes a plain boolean prop: read the computed out here. */
const canRename = computed(() => !!perms.value.canWrite);
const description = computed(() => full.value?.description ?? "");
const swarmId = computed(() => stackItem.value?.info.swarm_id ?? "");
const serverId = computed(() => stackItem.value?.info.server_id ?? "");
const state = computed(() => stackItem.value?.info.state);
const status = computed(() =>
  state.value === "unhealthy"
    ? stackItem.value?.info.status || undefined
    : undefined,
);

/** A quick link of `stack.config.links`, so the header offers the same ones. */
const links = computed(() => full.value?.config?.links ?? []);

const { mutateAsync: renameStack, isPending: renaming } = useWrite("RenameStack", {
  onSuccess: () => {
    toast(t("stacks.toast.renamed"), "success");
  },
});

async function onRename(next: string) {
  try {
    await renameStack({ id: props.id, name: next });
  } catch {
    // `useWrite` already toasted the failure.
  }
}
</script>

<template>
  <div class="stack-header">
    <EntityHeader
      :title="name"
      :subtitle="description || undefined"
      :level="1"
      :renamable="canRename"
      :renamable-disabled="renaming"
      @rename="onRename"
    >
      <template #eyebrow>
        <RouterLink class="stack-header__parent ak-small ak-muted" :to="`/stacks`">
          <Layers :size="13" />
          {{ t("resources.types.Stack") }}
        </RouterLink>
      </template>

      <template #badges>
        <StackStateBadge :id="props.id" />
        <span v-if="status" class="stack-header__status ak-small ak-muted">{{ status }}</span>
      </template>

      <template #subtitle>
        <span class="stack-header__meta">
          <RouterLink
            v-if="swarmId"
            class="ak-small"
            :to="`/swarms/${encodeURIComponent(swarmId)}`"
          >
            {{ t("stacks.header.swarm") }}: {{ swarmId }}
          </RouterLink>
          <RouterLink
            v-else-if="serverId"
            class="ak-small"
            :to="`/servers/${encodeURIComponent(serverId)}`"
          >
            {{ t("stacks.header.server") }}: {{ serverId }}
          </RouterLink>
          <a
            v-for="link in links"
            :key="link"
            class="ak-small"
            :href="link"
            target="_blank"
            rel="noreferrer noopener"
          >
            {{ link }}
          </a>
        </span>
      </template>

      <template #actions>
        <div class="stack-header__actions">
          <DeployStack :id="props.id" />
          <DeployStackIfChanged :id="props.id" />
          <PullStack :id="props.id" />
          <StartStopStack :id="props.id" />
          <PauseUnpauseStack :id="props.id" />
          <RestartStack :id="props.id" />
          <CheckStackForUpdate :id="props.id" />
          <RefreshStackCache :id="props.id" />
          <DestroyStack :id="props.id" />
        </div>
      </template>
    </EntityHeader>
  </div>
</template>

<style scoped>
.stack-header {
  display: grid;
  gap: 10px;
  min-width: 0;
}

.stack-header__parent {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  text-decoration: none;
}

.stack-header__meta {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 4px;
  min-width: 0;
}

.stack-header__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.stack-header__status {
  color: var(--muted);
}
</style>
