<script setup lang="ts">
/**
 * The Stack resource page header: icon, name (inline rename), state badge,
 * tags, deploy target and quick links. This replaces `ResourcePage`'s default
 * `EntityHeader`, so it renders the same icon / badges / tags as the shared
 * header. The execution buttons live only in the page's actions card
 * (`StackComponents.Executions`).
 */
import { computed } from "vue";
import { RouterLink } from "vue-router";
import { Layers } from "@/ui/ak-icons";
import { useI18n } from "@/i18n";
import { usePermissions, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { EntityHeader } from "@/ui";
import TagList from "@/components/common/TagList.vue";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import { useFullStack, useStackListItem } from "./use-stack";
import StackStateBadge from "./StackState.vue";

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
const tags = computed(() => stackItem.value?.tags ?? full.value?.tags ?? []);

/** Same glyph and state tint as the registry's `StackIcon`. */
const iconColor = computed(() => {
  switch (state.value) {
    case "running":
      return "var(--ok)";
    case "unhealthy":
    case "dead":
    case "down":
      return "var(--danger)";
    case "deploying":
    case "restarting":
    case "removing":
      return "var(--accent)";
    default:
      return "var(--muted)";
  }
});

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
      <template #icon>
        <Layers :size="22" :color="iconColor" :stroke-width="1.8" />
      </template>

      <template #eyebrow>
        <RouterLink class="stack-header__parent ak-small ak-muted" :to="`/stacks`">
          <Layers :size="13" />
          {{ t("resources.types.Stack") }}
        </RouterLink>
      </template>

      <template #badges>
        <StackStateBadge :id="props.id" />
        <TagList :tag-ids="tags" :max="3" />
        <span v-if="status" class="stack-header__status ak-small ak-muted">{{ status }}</span>
      </template>

      <template #subtitle>
        <span class="stack-header__meta">
          <span v-if="swarmId" class="stack-header__target ak-small">
            {{ t("stacks.header.swarm") }}:
            <ResourceLink :key="swarmId" type="Swarm" :id="swarmId" :icon-size="14" />
          </span>
          <span v-else-if="serverId" class="stack-header__target ak-small">
            {{ t("stacks.header.server") }}:
            <ResourceLink :key="serverId" type="Server" :id="serverId" :icon-size="14" />
          </span>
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
    </EntityHeader>
  </div>
</template>

<style scoped>
/* Replaces `ResourcePage`'s default header; no grid-column needed. */
.stack-header {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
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

.stack-header__target {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.stack-header__status {
  color: var(--muted);
}
</style>
