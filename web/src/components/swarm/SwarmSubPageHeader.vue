<script setup lang="ts">
/**
 * Shared header + body shell for the Swarm sub-pages.
 *
 * Mirrors `komodo-main/ui/src/resources/sub-page.tsx`'s `ResourceSubPage`:
 * entity header (name, state, status, icon intent) with breadcrumbs back to
 * the Swarm, an info strip, the `Execute` section (when the user may execute
 * on the Swarm), and the page's tabs/body.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { usePermissions } from "@/lib/hooks";
import { Breadcrumbs, StatusBadge, type StatusTone } from "@/ui";

const props = withDefaults(
  defineProps<{
    entityType: string;
    swarmId: string;
    swarmName?: string;
    name?: string;
    intent?: string;
    state?: string;
    status?: string;
    /** Key/value chips of related info (configs, secrets, node, service…). */
    info?: Array<{ label?: string; value?: string }>;
    /** Whether to show the Execute section. */
    executions?: boolean;
  }>(),
  {
    swarmName: undefined,
    name: undefined,
    intent: undefined,
    state: undefined,
    status: undefined,
    info: () => [],
    executions: false,
  },
);

const { t } = useI18n();
const permissions = usePermissions({ type: "Swarm", id: props.swarmId });

const showExecutions = computed(
  () => props.executions && permissions.value.canExecute,
);
const crumbs = computed(() => [
  { label: t("nav.resources.swarms"), to: "/swarms" },
  { label: props.swarmName ?? props.swarmId, to: `/swarms/${encodeURIComponent(props.swarmId)}` },
  { label: props.name ?? props.entityType },
]);
const badgeTone = computed<StatusTone>(() => {
  switch (props.intent) {
    case "Good":
      return "running";
    case "Warning":
      return "warning";
    case "Critical":
      return "error";
    case "Neutral":
      return "idle";
    default:
      return "unknown";
  }
});
</script>

<template>
  <div class="swarm-subpage">
    <Breadcrumbs :crumbs="crumbs" />

    <header class="swarm-subpage__head">
      <div class="swarm-subpage__title">
        <h1>{{ name ?? t("common.unknown") }}</h1>
        <StatusBadge v-if="state" :label="state" :tone="badgeTone" />
        <span v-if="status" class="swarm-subpage__status">{{ status }}</span>
      </div>
      <div class="swarm-subpage__meta">
        <span class="swarm-subpage__type">{{ entityType }}</span>
        <span
          v-for="(item, index) in info"
          :key="index"
          class="swarm-subpage__chip"
          :title="item.label"
        >
          <span v-if="item.label" class="swarm-subpage__chip-label">{{ item.label }}</span>
          {{ item.value ?? t("common.unknown") }}
        </span>
      </div>
    </header>

    <section v-if="showExecutions" class="swarm-subpage__exec">
      <h2>{{ t("common.execute") }}</h2>
      <div class="swarm-subpage__exec-actions">
        <slot name="executions" />
      </div>
    </section>

    <section class="swarm-subpage__body">
      <slot />
    </section>
  </div>
</template>

<style scoped>
.swarm-subpage {
  display: flex;
  flex-direction: column;
  gap: 18px;
  min-width: 0;
}

.swarm-subpage__head {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--border);
}

.swarm-subpage__title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.swarm-subpage__title h1 {
  margin: 0;
  font-size: 1.3rem;
  font-weight: 650;
  color: var(--text);
  overflow-wrap: anywhere;
}

.swarm-subpage__status {
  font-size: 0.86rem;
  color: var(--muted);
}

.swarm-subpage__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.swarm-subpage__type {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--accent-text);
  background: var(--accent-weak);
  padding: 2px 8px;
  border-radius: 999px;
}

.swarm-subpage__chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 2px 8px;
  font-size: 0.8rem;
  color: var(--text-2);
  background: var(--panel-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-8, 8px);
}

.swarm-subpage__chip-label {
  color: var(--muted);
}

.swarm-subpage__exec {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.swarm-subpage__exec h2 {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 650;
  color: var(--text);
}

.swarm-subpage__exec-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.swarm-subpage__body {
  min-width: 0;
}
</style>
