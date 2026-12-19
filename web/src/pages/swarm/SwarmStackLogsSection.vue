<script setup lang="ts">
/**
 * Logs of a Swarm Stack: the stack has no single log stream, so the user picks
 * which of its services to read (`GetSwarmServiceLog` / `SearchSwarmServiceLog`
 * through `LogSection`). Docker can list a stack without services (e.g. while it
 * is removed), hence the empty-state handling.
 *
 * Mirrors `komodo-main/ui/src/pages/swarm/stack/logs.tsx`.
 */
import { computed, ref, watch } from "vue";
import { useI18n } from "@/i18n";
import LogSection from "@/components/common/LogSection.vue";

const props = defineProps<{
  swarmId: string;
  serviceNames: string[];
}>();

const { t } = useI18n();
const selected = ref<string | undefined>(undefined);

// Keep the selection valid as the stack's services change.
watch(
  () => props.serviceNames,
  (names) => {
    if (selected.value && names.includes(selected.value)) return;
    selected.value = names[0];
  },
  { immediate: true },
);

/** Docker can list a stack without services while it is removed. */
const service = computed(() => selected.value ?? "");
</script>

<template>
  <div class="swarm-stack-logs">
    <div class="swarm-stack-logs__picker">
      <label for="swarm-stack-log-service">{{ t("swarm.stack.selectService") }}</label>
      <select id="swarm-stack-log-service" v-model="selected">
        <option v-for="name in serviceNames" :key="name" :value="name">{{ name }}</option>
      </select>
    </div>

    <LogSection
      :target="{ type: 'SwarmService', swarmId, service }"
      :disabled="!serviceNames.length"
    />
  </div>
</template>

<style scoped>
.swarm-stack-logs {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.swarm-stack-logs__picker {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.86rem;
  color: var(--muted);
}
.swarm-stack-logs__picker select {
  padding: 5px 9px;
  font: inherit;
  color: var(--text);
  background: var(--panel);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-8, 8px);
}
</style>
