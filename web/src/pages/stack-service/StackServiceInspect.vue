<script setup lang="ts">
/**
 * The Container Inspect of one Stack service (`InspectStackContainer`), or the
 * Swarm service Inspect for a Swarm Stack (`InspectStackSwarmService`).
 *
 * Mirrors `komodo-main/ui/src/pages/stack-service/inspect.tsx`: the raw JSON
 * Core returns, read only for a user with the `Inspect` specific permission.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { usePermissions, useRead } from "@/lib/hooks";
import { CodeEditor, SectionCard } from "@/ui";

const props = withDefaults(
  defineProps<{
    stackId: string;
    service: string;
    /** Read the Swarm service Inspect rather than the container's. */
    swarm?: boolean;
    /** The container is not on the host: nothing to inspect. */
    unavailable?: boolean;
  }>(),
  { swarm: false, unavailable: false },
);

const { t } = useI18n();

const perms = usePermissions({ type: "Stack", id: props.stackId });

const canInspect = computed(() => perms.value.specificInspect || perms.value.canRead);

/**
 * The two Inspect reads, each with its own literal type (`useRead` takes the
 * read type statically) and only the one the props select is sent.
 */
const enabled = computed(
  () => canInspect.value && !props.unavailable && !!props.service,
);

const containerInspect = useRead(
  "InspectStackContainer",
  () => ({ stack: props.stackId, service: props.service }),
  { enabled: computed(() => enabled.value && !props.swarm) },
);
const swarmServiceInspect = useRead(
  "InspectStackSwarmService",
  () => ({ stack: props.stackId, service: props.service }),
  { enabled: computed(() => enabled.value && props.swarm) },
);

/** The raw Inspect answer of the read the props select. */
const inspect = computed<unknown>(() =>
  props.swarm ? swarmServiceInspect.data.value : containerInspect.data.value,
);

const loading = computed(() =>
  props.swarm
    ? swarmServiceInspect.isPending.value
    : containerInspect.isPending.value,
);

const failed = computed(() =>
  props.swarm
    ? !!swarmServiceInspect.error.value
    : !!containerInspect.error.value,
);

const json = computed(() =>
  inspect.value === undefined ? "" : JSON.stringify(inspect.value, null, 2),
);

const error = computed(() => {
  if (props.unavailable) return t("stacks.service.inspectUnavailable");
  if (failed.value) return t("stacks.service.inspectFailed");
  return "";
});
</script>

<template>
  <SectionCard :title="t('resources.tabInspect')" :loading="loading">
    <p v-if="error" class="ak-small ak-muted">{{ error }}</p>
    <p v-else-if="!json" class="ak-small ak-muted">{{ t("stacks.service.inspectEmpty") }}</p>
    <CodeEditor v-else :model-value="json" language="json" read-only :height="480" />
  </SectionCard>
</template>
