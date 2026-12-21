<script setup lang="ts">
/**
 * The Swarm / Server picker of a Stack's deploy target.
 *
 * A Stack runs on a Swarm (Swarm mode) or on a Server (Compose mode), never
 * both: picking one clears the other. The Swarm picker only shows while no
 * Server is picked, and only when Swarms exist at all.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";

const props = withDefaults(
  defineProps<{
    swarmId?: string;
    serverId?: string;
    hasSwarms?: boolean;
    disabled?: boolean;
  }>(),
  { swarmId: undefined, serverId: undefined, hasSwarms: false, disabled: false },
);

const emit = defineEmits<{
  (e: "update", patch: { swarm_id?: string; server_id?: string }): void;
}>();

const { t } = useI18n();

const swarms = useRead("ListSwarms", {}, { enabled: computed(() => props.hasSwarms) });
const servers = useRead("ListServers", {});

const showSwarm = computed(() => props.hasSwarms && !props.serverId);
const showServer = computed(() => !props.hasSwarms || !props.swarmId);

function pickSwarm(value: string) {
  emit("update", { swarm_id: value, server_id: "" });
}

function pickServer(value: string) {
  emit("update", { server_id: value, swarm_id: "" });
}
</script>

<template>
  <div class="stack-deploy-target">
    <label v-if="showSwarm" class="ak-field">
      <span class="ak-label">{{ t("stacks.config.swarm") }}</span>
      <select
        class="ak-select"
        :value="swarmId ?? ''"
        :disabled="disabled"
        @change="pickSwarm(($event.target as HTMLSelectElement).value)"
      >
        <option value="">{{ t("stacks.config.selectSwarm") }}</option>
        <option v-for="swarm in swarms.data.value ?? []" :key="swarm.id" :value="swarm.id">
          {{ swarm.name }}
        </option>
      </select>
      <span class="ak-hint">{{ t("stacks.config.swarmHint") }}</span>
    </label>

    <label v-if="showServer" class="ak-field">
      <span class="ak-label">{{ t("stacks.config.server") }}</span>
      <select
        class="ak-select"
        :value="serverId ?? ''"
        :disabled="disabled"
        @change="pickServer(($event.target as HTMLSelectElement).value)"
      >
        <option value="">{{ t("stacks.config.selectServer") }}</option>
        <option v-for="server in servers.data.value ?? []" :key="server.id" :value="server.id">
          {{ server.name }}
        </option>
      </select>
      <span class="ak-hint">{{ t("stacks.config.serverHint") }}</span>
    </label>

    <p class="ak-small ak-muted">{{ t("stacks.config.deployTargetHint") }}</p>
  </div>
</template>

<style scoped>
.stack-deploy-target {
  display: grid;
  gap: 10px;
  max-width: 640px;
}

.stack-deploy-target .ak-field {
  display: grid;
  gap: 6px;
}

.stack-deploy-target .ak-label {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-2);
}

.stack-deploy-target .ak-hint {
  font-size: 12px;
  color: var(--muted);
}
</style>
