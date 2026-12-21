<script setup lang="ts">
/**
 * Inspect panel for the Swarm read APIs.
 *
 * Renders the JSON answer of any Swarm `Inspect*` request in a read-only code
 * editor (the shared `InspectSection` surface, typed per request).
 */
import { computed } from "vue";
import { useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { CodeEditor, EmptyState } from "@/ui";

type InspectType =
  | "InspectSwarm"
  | "InspectSwarmNode"
  | "InspectSwarmStack"
  | "InspectSwarmService"
  | "InspectSwarmTask"
  | "InspectSwarmConfig"
  | "InspectSwarmSecret";

const props = withDefaults(
  defineProps<{
    type: InspectType;
    /** The request params for `type` (e.g. `{ swarm, node }`). */
    params: Record<string, string>;
    title?: string;
  }>(),
  { title: undefined },
);

const { t } = useI18n();

const request = useRead(props.type, () => props.params as never);

const json = computed(() => {
  const data = request.data.value;
  return data ? JSON.stringify(data, null, 2) : "";
});
</script>

<template>
  <section class="inspect-request">
    <header class="inspect-request__head">
      <h3>{{ title ?? t("swarm.tabs.inspect") }}</h3>
      <span class="inspect-request__api ak-mono">{{ type }}</span>
    </header>

    <EmptyState
      v-if="request.error.value"
      :title="t('errors.requestFailed')"
      :description="t('swarm.inspect.failed')"
    />
    <p v-else-if="request.isPending.value" class="inspect-request__loading">
      {{ t("common.loading") }}
    </p>
    <CodeEditor v-else :model-value="json || 'NO DATA'" language="json" read-only />
  </section>
</template>

<style scoped>
.inspect-request {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.inspect-request__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.inspect-request__head h3 {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 650;
  color: var(--text);
}
.inspect-request__api {
  font-size: 0.78rem;
  color: var(--muted);
}
.inspect-request__loading {
  margin: 0;
  padding: 20px;
  color: var(--muted);
  font-size: 0.9rem;
}
.ak-mono {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, monospace);
}
</style>
