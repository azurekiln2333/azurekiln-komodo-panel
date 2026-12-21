<script setup lang="ts">
/**
 * The state badge of a Stack row and header.
 *
 * Mirrors `StackComponents.State` in `komodo-main/ui/src/resources/stack/index.tsx`:
 * the Stack's state as a chip, tinted by `stackTone`, flagged when a newer
 * image is pending for at least one service. It reads the shared `ListStacks`
 * cache, so a table of rows costs one request.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { StatusBadge } from "@/ui";
import { useStackListItem } from "./use-stack";
import { stackBadge } from "./StackState";

const props = withDefaults(
  defineProps<{
    /** The Stack id or name. */
    id: string;
    /** Show the "update available" hint next to the state. */
    showUpdate?: boolean;
  }>(),
  { showUpdate: true },
);

const { t } = useI18n();

const stack = useStackListItem(() => props.id);

const badge = computed(() =>
  stackBadge(stack.value?.info.state, stack.value?.info.services),
);

/** Static keys only: the i18n audit resolves `t()` calls at build time. */
const STATE_LABELS: Record<string, string> = {
  deploying: "stacks.state.deploying",
  running: "stacks.state.running",
  paused: "stacks.state.paused",
  stopped: "stacks.state.stopped",
  created: "stacks.state.created",
  restarting: "stacks.state.restarting",
  dead: "stacks.state.dead",
  removing: "stacks.state.removing",
  unhealthy: "stacks.state.unhealthy",
  down: "stacks.state.down",
  unknown: "stacks.state.unknown",
};

const label = computed(
  () => t(STATE_LABELS[badge.value.label] ?? "stacks.state.unknown"),
);
</script>

<template>
  <span class="stack-state">
    <StatusBadge :label="label" :tone="badge.tone" />
    <span
      v-if="showUpdate && badge.updateAvailable"
      class="ak-badge is-sm is-primary"
      :title="t('stacks.updateAvailableHint')"
    >
      <svg
        class="ak-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M12 19V5m0 0-6 6m6-6 6 6" />
      </svg>
      {{ t("stacks.updateAvailable") }}
    </span>
  </span>
</template>

<style scoped>
.stack-state {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
</style>
