<script setup lang="ts">
/**
 * A link to a Docker-level Swarm resource (Node / Stack / Service / Task /
 * Config / Secret).
 *
 * Routes to `/swarms/:id/swarm-<type>/<resourceId>`, matching
 * `komodo-main/ui/src/components/swarm/link.tsx`.
 */
import { computed } from "vue";
import { RouterLink } from "vue-router";
import { HelpCircle } from "@/ui/ak-icons";
import SwarmLinkIcon from "@/components/swarm/SwarmLinkIcon.vue";
import { swarmResourcePath, type SwarmResourceType } from "@/components/swarm/types";
import { useI18n } from "@/i18n";

const props = withDefaults(
  defineProps<{
    type: SwarmResourceType;
    swarmId: string;
    resourceId: string | undefined;
    name: string | undefined;
    /** Render dimmed (e.g. an inactive reference). */
    dimmed?: boolean;
  }>(),
  { dimmed: false },
);

const { t } = useI18n();

const to = computed(() =>
  props.resourceId ? swarmResourcePath(props.swarmId, props.type, props.resourceId) : undefined,
);
const title = computed(() =>
  t("swarm.link.title", {
    type: t(`swarm.type.${props.type.toLowerCase()}`),
    name: props.name ?? t("common.unknown"),
  }),
);
</script>

<template>
  <RouterLink
    v-if="to"
    :to="to"
    class="swarm-link"
    :class="{ 'is-dimmed': dimmed }"
    :title="title"
  >
    <SwarmLinkIcon :type="type" :swarm-id="swarmId" :resource-id="resourceId" />
    <span class="swarm-link__name">{{ name }}</span>
    <slot name="extra" />
  </RouterLink>
  <span v-else class="swarm-link swarm-link--missing">
    <HelpCircle :size="16" />
    {{ t("common.unknown") }}
  </span>
</template>

<style scoped>
.swarm-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
  color: inherit;
  text-decoration: none;
  font-weight: 500;
}

.swarm-link:hover .swarm-link__name {
  text-decoration: underline;
  color: var(--accent);
}

.swarm-link__name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  min-width: 0;
  max-width: min(300px, 100%);
}

.swarm-link.is-dimmed {
  opacity: 0.65;
}

.swarm-link--missing {
  color: var(--muted);
}
</style>
