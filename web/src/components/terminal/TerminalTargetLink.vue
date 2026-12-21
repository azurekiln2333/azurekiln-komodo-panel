<script setup lang="ts">
/**
 * Renders the target of a Komodo Terminal as a link:
 *  - Server      -> `/servers/:id`
 *  - Container   -> `/servers/:id/container/:container`
 *  - Stack       -> `/stacks/:id` (+ `/stacks/:id/service/:service`)
 *  - Deployment  -> `/deployments/:id`
 *
 * Ported from `komodo-main/ui/src/pages/terminals/target-link.tsx`.
 */
import { computed } from "vue";
import { RouterLink } from "vue-router";
import type { Types } from "@/api/komodo-client";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import { containerLink, stackServiceLink } from "@/lib/links";
import { useI18n } from "@/i18n";

const props = defineProps<{ target: Types.TerminalTarget }>();

const { t } = useI18n();

const stackPath = computed(() => {
  if (props.target.type !== "Stack") return "";
  return props.target.params.stack
    ? `/${"stacks"}/${props.target.params.stack}`
    : "";
});
</script>

<template>
  <span class="terminal-target-link">
    <template v-if="target.type === 'Server'">
      <ResourceLink type="Server" :id="target.params.server ?? ''" />
    </template>

    <template v-else-if="target.type === 'Container'">
      <RouterLink
        :to="containerLink(target.params.server, target.params.container)"
        class="hover-underline"
      >
        {{ target.params.container }}
      </RouterLink>
    </template>

    <template v-else-if="target.type === 'Stack'">
      <ResourceLink type="Stack" :id="target.params.stack" />
      <template v-if="target.params.service">
        <span class="sep">/</span>
        <RouterLink
          v-if="stackPath"
          :to="stackServiceLink(target.params.stack, target.params.service)"
          class="hover-underline"
        >
          {{ target.params.service }}
        </RouterLink>
        <span v-else>{{ target.params.service }}</span>
      </template>
    </template>

    <template v-else-if="target.type === 'Deployment'">
      <ResourceLink type="Deployment" :id="target.params.deployment" />
    </template>

    <template v-else>
      <span class="ak-muted">{{ t("common.unknown") }}</span>
    </template>
  </span>
</template>

<style scoped>
.terminal-target-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex-wrap: wrap;
}
.sep {
  color: var(--faint);
}
</style>
