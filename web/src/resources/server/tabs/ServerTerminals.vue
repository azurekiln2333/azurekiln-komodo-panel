<script setup lang="ts">
/**
 * The Server's Terminals tab: the shared `TerminalSection` instantiated for
 * this Server's target.
 *
 * Mirrors the Terminals tab of `komodo-main/ui/src/resources/server/tabs.tsx`:
 * the tab itself is disabled when the Periphery refuses terminals (or the
 * user lacks the Specific Permission), so this component is only mounted
 * once both are satisfied.
 */
import { computed } from "vue";
import type { Types } from "@/api/komodo-client";
import TerminalSection from "@/components/terminal/TerminalSection.vue";
import { useI18n } from "@/i18n";

const props = defineProps<{ id: string }>();

const { t } = useI18n();

/** The target shape `ListTerminals` / `CreateTerminal` take. */
const target = computed<Types.TerminalTarget>(() => ({
  type: "Server",
  params: { server: props.id },
}));
</script>

<template>
  <TerminalSection :target="target" :title="t('terminals.title')" />
</template>
