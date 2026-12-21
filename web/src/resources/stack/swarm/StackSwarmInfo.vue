<script setup lang="ts">
/**
 * The Swarm Info tab: `InspectStackSwarmInfo` (the `docker stack` view) and
 * `InspectStackSwarmService` for each service of the Stack.
 *
 * Shown only while the Stack targets a Swarm: a Compose Stack has no Swarm
 * information to inspect.
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { usePermissions, useRead } from "@/lib/hooks";
import { Panel, Pill } from "@/ui";
import StackCodeEditor from "../config/StackCodeEditor.vue";
import { useStackListItem, useStackServices } from "../use-stack";

const props = defineProps<{ id: string }>();

const { t } = useI18n();

const stackItem = useStackListItem(() => props.id);
const swarmId = computed(() => stackItem.value?.info.swarm_id);
const isSwarm = computed(() => !!swarmId.value);

const services = useStackServices(() => props.id, false);
const serviceNames = computed(
  () => services.data.value?.filter((s) => s.swarm_service).map((s) => s.service) ?? [],
);

const perms = usePermissions({ type: "Stack", id: props.id });
const canInspect = computed(() =>
  perms.value.specific.some((permission) => permission === "Inspect"),
);
const selectedService = ref<string | undefined>(undefined);
const serviceTarget = computed(() => selectedService.value ?? serviceNames.value[0]);

const swarmInfo = useRead("InspectStackSwarmInfo", () => ({ stack: props.id }), {
  enabled: computed(() => isSwarm.value && canInspect.value),
});

const swarmService = useRead(
  "InspectStackSwarmService",
  () => ({ stack: props.id, service: serviceTarget.value ?? "" }),
  { enabled: computed(() => isSwarm.value && canInspect.value && !!serviceTarget.value) },
);

const infoJson = computed(() =>
  swarmInfo.data.value ? JSON.stringify(swarmInfo.data.value, null, 2) : "NO DATA",
);
const serviceJson = computed(() =>
  swarmService.data.value ? JSON.stringify(swarmService.data.value, null, 2) : "NO DATA",
);
</script>

<template>
  <div v-if="isSwarm" class="stack-swarm-info">
    <template v-if="canInspect">
      <Panel :title="t('stacks.swarmInfo.title')" :subtitle="t('stacks.swarmInfo.hint')">
        <StackCodeEditor :value="infoJson" language="json" read-only height="420px" :aria-label="t('stacks.swarmInfo.title')" />
      </Panel>

      <Panel :title="t('stacks.swarmInfo.serviceTitle')">
        <template #actions>
          <div class="stack-swarm-info__services">
            <button
              v-for="service in serviceNames"
              :key="service"
              type="button"
              class="ak-badge is-sm"
              :class="{ 'is-primary': serviceTarget === service }"
              :aria-pressed="serviceTarget === service"
              @click="selectedService = service"
            >
              {{ service }}
            </button>
            <span v-if="!serviceNames.length" class="ak-small ak-muted">
              {{ t("stacks.swarmInfo.noServices") }}
            </span>
          </div>
        </template>

        <StackCodeEditor
          v-if="serviceTarget"
          :value="serviceJson"
          language="json"
          read-only
          height="420px"
          :aria-label="t('stacks.swarmInfo.serviceTitle')"
        />
        <p v-else class="ak-small ak-muted">{{ t("stacks.swarmInfo.noServices") }}</p>
      </Panel>
    </template>

    <Pill v-else tone="warn">{{ t("stacks.swarmInfo.noPermission") }}</Pill>
  </div>
</template>

<style scoped>
.stack-swarm-info {
  display: grid;
  gap: 16px;
  min-width: 0;
}

.stack-swarm-info__services {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.stack-swarm-info__services .ak-badge {
  cursor: pointer;
  border: 1px solid var(--border);
  background: var(--panel);
  color: var(--text-2);
}

.stack-swarm-info__services .ak-badge.is-primary {
  background: var(--accent-weak);
  border-color: var(--accent);
  color: var(--accent-text);
}
</style>
