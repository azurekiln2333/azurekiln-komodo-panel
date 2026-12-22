<script setup lang="ts">
/**
 * The commands to join a machine to the Swarm, as a manager or as a worker.
 *
 * Mirrors `komodo-main/ui/src/resources/swarm/join-commands.tsx`:
 *  - the manager address comes from a READY node's `ManagerAddr`
 *  - join tokens come from `InspectSwarm` (writers only)
 *  - tokens are credentials: masked until revealed, never in a tooltip
 */
import { computed, ref } from "vue";
import { Eye, EyeOff } from "@/ui/ak-icons";
import { Types } from "@/api/komodo-client";
import { useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { Button, CopyButton, EmptyState } from "@/ui";

const props = defineProps<{ id: string }>();

const { t } = useI18n();
const show = ref(false);

const nodes = useRead("ListSwarmNodes", () => ({ swarm: props.id }));
const inspect = useRead("InspectSwarm", () => ({ swarm: props.id }));

const addr = computed(
  () =>
    nodes.data.value?.find((node) => node.State === Types.NodeState.READY && node.ManagerAddr)
      ?.ManagerAddr,
);

const tokens = computed(() => inspect.data.value?.JoinTokens);

/** Why there are no commands to show, once loaded. */
const missing = computed<string | undefined>(() => {
  if (inspect.error.value) return t("swarm.join.inspectFailed");
  if (nodes.error.value) return t("swarm.join.listNodesFailed");
  if (inspect.data.value && !tokens.value) return t("swarm.join.needsWrite");
  if (nodes.data.value && !addr.value) return t("swarm.join.noReadyManager");
  return undefined;
});

function command(token: string | undefined, shown: boolean): string {
  return `docker swarm join --token ${shown ? token : "*".repeat(12)} ${addr.value}`;
}

const rows = computed(() => [
  { label: t("swarm.join.asManager"), token: tokens.value?.Manager, key: "manager" },
  { label: t("swarm.join.asWorker"), token: tokens.value?.Worker, key: "worker" },
]);
</script>

<template>
  <div class="join-commands">
    <div class="join-commands__header">
      <p class="ak-muted">{{ t("swarm.join.description") }}</p>
      <Button variant="ghost" size="sm" @click="show = !show">
        <EyeOff v-if="show" :size="15" />
        <Eye v-else :size="15" />
        {{ show ? t("common.hide") : t("common.show") }}
      </Button>
    </div>

    <template v-if="addr && tokens">
      <div v-for="row in rows" :key="row.key" class="join-commands__row">
        <span class="join-commands__label">{{ row.label }}</span>
        <div class="join-commands__command">
          <code class="join-commands__code">{{ command(row.token, show) }}</code>
          <CopyButton
            :content="command(row.token, true)"
            :label="t('swarm.join.copyLabel', { role: row.label })"
            size="sm"
          />
        </div>
      </div>
    </template>

    <p v-else-if="missing" class="join-commands__error">{{ missing }}</p>
    <EmptyState
      v-else
      :title="t('common.loading')"
      :description="t('swarm.join.loadingDescription')"
    />
  </div>
</template>

<style scoped>
.join-commands {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.join-commands__header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px 12px;
}

.join-commands__header p {
  margin: 0;
  flex: 1 1 220px;
  min-width: 0;
  font-size: 0.9rem;
}

.join-commands__row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.join-commands__label {
  font-weight: 600;
  font-size: 0.88rem;
  color: var(--text-2);
}

.join-commands__command {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  min-width: 0;
}

.join-commands__code {
  flex: 1 1 220px;
  min-width: 0;
  max-width: 100%;
  padding: 8px 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--mono);
  font-size: 0.82rem;
  background: var(--panel-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-8, 8px);
  color: var(--text);
}

.join-commands__error {
  margin: 0;
  color: var(--danger);
  font-size: 0.9rem;
}
</style>
