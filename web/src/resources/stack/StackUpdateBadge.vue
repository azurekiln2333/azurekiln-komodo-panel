<script setup lang="ts">
/**
 * The small "update available" badge of a Stack list row (and anywhere its
 * list item info is at hand): shows only while the Stack is up and at least
 * one service has a newer image.
 *
 * Mirrors `StackUpdateAvailableBadge` in
 * `komodo-main/ui/src/resources/stack/update-available.tsx`.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { useStackListItem } from "./use-stack";

const props = defineProps<{ id: string }>();

const { t } = useI18n();
const stack = useStackListItem(() => props.id);

const state = computed(() => stack.value?.info.state ?? "unknown");
const servicesWithUpdate = computed(
  () => stack.value?.info.services?.filter((s) => s.update_available) ?? [],
);
const visible = computed(
  () =>
    !!stack.value &&
    state.value !== "down" &&
    state.value !== "unknown" &&
    servicesWithUpdate.value.length > 0,
);
</script>

<template>
  <span
    v-if="visible"
    class="ak-badge is-sm is-primary stack-update-badge"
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
    >
      <path d="M12 19V5m0 0-6 6m6-6 6 6" />
    </svg>
    {{ t("stacks.updateAvailable") }}
  </span>
</template>

<style scoped>
.stack-update-badge {
  gap: 4px;
  white-space: nowrap;
}
.stack-update-badge .ak-icon {
  width: 12px;
  height: 12px;
}
</style>
