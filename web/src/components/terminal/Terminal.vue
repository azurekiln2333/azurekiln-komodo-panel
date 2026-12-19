<script setup lang="ts">
/**
 * Lazy loader for `XTermView.vue`.
 *
 * `@xterm/xterm` + `@xterm/addon-fit` + their stylesheet are pulled in
 * only when a terminal is actually rendered, keeping the entry chunk
 * lean (login + dashboard never pay for the terminal bundle).
 */
import { defineAsyncComponent } from "vue";

const XTermView = defineAsyncComponent(() => import("./XTermView.vue"));

export interface TerminalProps {
  /** Builds the WebSocket for this terminal (Komodo binary protocol). */
  makeWs: (callbacks: import("@/api/komodo-client").TerminalCallbacks) => WebSocket | undefined;
  /** The terminal tab is visible (hidden ones skip reconnect / fit). */
  selected: boolean;
  /** Flip to force a reconnect of the current websocket. */
  reconnect?: boolean;
  /** Flip to clear the viewport. */
  clear?: boolean;
}

defineProps<TerminalProps>();
</script>

<template>
  <XTermView :make-ws="makeWs" :selected="selected" :reconnect="reconnect" :clear="clear" />
</template>
