<script lang="ts">
/**
 * The default component, also exported under its own name: the pages use
 * both `import X from` and `import { X } from`.
 */
export { default as NewWithDeployTarget } from "./NewWithDeployTarget.vue";
</script>

<script setup lang="ts">
/**
 * "New Stack" / "New Deployment" with the deploy target chosen inline: a
 * Stack runs on a Server or a Swarm, so the modal offers both and the new
 * resource carries the pick as its `server_id` / `swarm_id`.
 *
 * Ported from `komodo-main/ui/src/resources/new-with-deploy-target.tsx`.
 */
import { computed, ref } from "vue";
import { useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import NewResourceModal from "./NewResourceModal.vue";
import ResourceSelector from "./ResourceSelector.vue";

const props = withDefaults(
  defineProps<{
    type: "Stack" | "Deployment";
    /** The page already names the Server (eg. a Server's Stacks tab). */
    serverId?: string;
    /** The page already names the Swarm. */
    swarmId?: string;
    /** Deployment only: the Build its image comes from. */
    buildId?: string;
    /** Stack only: the Repo its compose file comes from. */
    repoId?: string;
  }>(),
  {},
);

const { t } = useI18n();

const pickedServer = ref("");
const pickedSwarm = ref("");

/** Only offer a Swarm when the user has one. */
const swarmQuery = useRead("ListSwarms", {}, {}) as unknown as {
  data: { value?: unknown[] };
};
const hasSwarms = computed(() => !!swarmQuery.data.value?.length);

/** The Server / Swarm the new resource will belong to. */
const resolvedServer = computed(() => props.serverId ?? pickedServer.value);
const resolvedSwarm = computed(() => props.swarmId ?? pickedSwarm.value);

/** A page-supplied target leaves nothing to pick. */
const pickingInline = computed(() => !props.serverId && !props.swarmId);

/** Hide the Swarm picker once a Server is picked, and the reverse. */
const showServerPicker = computed(
  () => pickingInline.value && !pickedSwarm.value,
);
const showSwarmPicker = computed(
  () => pickingInline.value && hasSwarms.value && !pickedServer.value,
);

/** The config of a brand-new resource, from the page's context. */
function config(): Record<string, unknown> {
  return {
    server_id: resolvedServer.value,
    swarm_id: resolvedSwarm.value,
    ...(props.buildId
      ? { image: { type: "Build", params: { build_id: props.buildId } } }
      : {}),
    ...(props.repoId ? { linked_repo: props.repoId } : {}),
  };
}

/**
 * What a copy takes from the page, not from the template: `Copy<Type>` only
 * takes a name, so the template's own `server_id` / `swarm_id` would stick.
 */
function copyConfig(): Record<string, unknown> {
  return {
    ...(props.serverId || pickedServer.value
      ? { server_id: resolvedServer.value, swarm_id: "" }
      : {}),
    ...(props.swarmId || pickedSwarm.value
      ? { swarm_id: resolvedSwarm.value, server_id: "" }
      : {}),
    ...(props.buildId
      ? { image: { type: "Build", params: { build_id: props.buildId } } }
      : {}),
    ...(props.repoId ? { linked_repo: props.repoId } : {}),
  };
}
</script>

<template>
  <NewResourceModal
    :type="type"
    :config="config"
    :copy-config="copyConfig"
    :show-template-selector="
      !!serverId || !!swarmId || (!pickedServer && !pickedSwarm)
    "
  >
    <template #extra>
      <label v-if="showServerPicker" class="ak-field">
        <span class="ak-hint">{{ t("resources.types.Server") }}</span>
        <ResourceSelector
          type="Server"
          :selected="pickedServer"
          :placeholder="t('common.selectPlaceholder')"
          @update:selected="pickedServer = $event"
        />
      </label>

      <label v-if="showSwarmPicker" class="ak-field">
        <span class="ak-hint">{{ t("resources.types.Swarm") }}</span>
        <ResourceSelector
          type="Swarm"
          :selected="pickedSwarm"
          :placeholder="t('common.selectPlaceholder')"
          @update:selected="pickedSwarm = $event"
        />
      </label>
    </template>
  </NewResourceModal>
</template>
