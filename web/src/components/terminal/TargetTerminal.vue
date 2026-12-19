<script setup lang="ts">
/**
 * Connects a single Komodo Terminal (a target + terminal name) to
 * `XTermView`. Ported from `komodo-main/ui/src/components/terminal/target.tsx`.
 */
import { computed } from "vue";
import type { TerminalCallbacks, Types } from "@/api/komodo-client";
import { komodoClient } from "@/lib/hooks";
import Terminal from "./Terminal.vue";

const props = withDefaults(
  defineProps<{
    terminal: string;
    target: Types.TerminalTarget;
    selected: boolean;
    reconnect?: boolean;
    clear?: boolean;
  }>(),
  { reconnect: false, clear: false },
);

const makeWs = computed(() => (callbacks: TerminalCallbacks) => {
  return komodoClient().connect_terminal({
    query: { target: props.target, terminal: props.terminal },
    ...callbacks,
  });
});
</script>

<template>
  <Terminal
    :make-ws="makeWs"
    :selected="selected"
    :reconnect="reconnect"
    :clear="clear"
  />
</template>
