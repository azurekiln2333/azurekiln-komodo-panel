<script setup lang="ts">
/**
 * Swarm header info: a count of Swarm resources (Nodes / Stacks / Services /
 * Tasks / Configs / Secrets) with a hoverable/popover list of each one and
 * its state badge.
 *
 * Mirrors `komodo-main/ui/src/resources/swarm/header-info.tsx`.
 */
import { computed, ref } from "vue";
import { useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { StatusBadge } from "@/ui";
import SwarmResourceLink from "@/components/swarm/SwarmResourceLink.vue";
import type { SwarmColorIntention } from "@/components/swarm/color";
import { intentionTone } from "@/components/swarm/tone";

type InfoType = "Node" | "Stack" | "Service" | "Task" | "Config" | "Secret";

const props = defineProps<{
  swarmId: string;
  type: InfoType;
  resourceId: (resource: any) => string | undefined;
  resourceName: (resource: any) => string | undefined;
  resourceState: (resource: any) => string | undefined;
  resourceStateIntent: (resource: any) => SwarmColorIntention;
}>();

const { t } = useI18n();
const open = ref(false);

const resources = useRead(
  `ListSwarm${props.type}s` as "ListSwarmNodes",
  () => ({ swarm: props.swarmId }),
);

const count = computed(() => resources.data.value?.length ?? 0);
const noun = computed(() => {
  const key = props.type.toLowerCase();
  return count.value === 1 ? t(`swarm.headerInfo.${key}One`) : t(`swarm.headerInfo.${key}Many`);
});

const rowTone = (resource: unknown) =>
  intentionTone(props.resourceStateIntent(resource));
</script>

<template>
  <span
    class="swarm-header-info"
    tabindex="0"
    @mouseenter="open = true"
    @mouseleave="open = false"
    @focus="open = true"
    @blur="open = false"
  >
    <span v-if="resources.data.value !== undefined">
      <b>{{ count }}</b> {{ noun }}
    </span>
    <span v-else class="swarm-header-info__loader" aria-hidden="true" />

    <div v-if="open && resources.data.value?.length" class="swarm-header-info__pop" role="tooltip">
      <div
        v-for="resource in resources.data.value"
        :key="resourceId(resource)"
        class="swarm-header-info__row"
      >
        <SwarmResourceLink
          :type="type"
          :swarm-id="swarmId"
          :resource-id="resourceId(resource)"
          :name="resourceName(resource)"
        />
        <StatusBadge
          :label="resourceState(resource) ?? t('common.unknown')"
          :tone="rowTone(resource)"
        />
      </div>
    </div>
  </span>
</template>

<style scoped>
.swarm-header-info {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
  max-width: 100%;
  min-width: 0;
  cursor: default;
  font-size: 0.92rem;
  color: var(--text-2);
}

.swarm-header-info__loader {
  display: inline-block;
  width: 14px;
  height: 14px;
  border: 2px solid var(--border);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: swarm-spin 0.7s linear infinite;
}

@keyframes swarm-spin {
  to {
    transform: rotate(360deg);
  }
}

.swarm-header-info__pop {
  position: absolute;
  top: 100%;
  left: 0;
  z-index: 40;
  width: max-content;
  max-width: min(360px, 78vw);
  min-width: 200px;
  max-height: 320px;
  overflow: auto;
  padding: 8px;
  margin-top: 6px;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius-8, 8px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.swarm-header-info__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px 12px;
  min-width: 0;
  padding: 6px 8px;
  border: 1px solid var(--border);
  border-radius: var(--radius-4, 4px);
}

@media (prefers-reduced-motion: reduce) {
  .swarm-header-info__loader {
    animation: none;
  }
}
</style>
