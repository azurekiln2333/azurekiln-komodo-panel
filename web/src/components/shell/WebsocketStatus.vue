<script setup lang="ts">
/**
 * Live websocket indicator in the topbar.
 *
 * A green dot means the `/ws/update` stream is open, red means it dropped.
 * Clicking reconnects immediately (Komodo shows the same affordance), and the
 * tooltip says what the click will do so the dot is not a mystery.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { useWebsocket } from "@/lib/socket";

const { connected, reconnect } = useWebsocket();
const { t } = useI18n();

const label = computed(() =>
  connected.value ? t("ws.connected") : t("ws.disconnected"),
);

const title = computed(() =>
  connected.value ? t("ws.connectedClick") : t("ws.disconnectedClick"),
);

function onClick() {
  reconnect();
}
</script>

<template>
  <button
    class="ak-icon-btn ws-status"
    :class="{ 'is-connected': connected }"
    type="button"
    :title="title"
    :aria-label="`${label} — ${title}`"
    @click="onClick"
  >
    <span class="dot" aria-hidden="true" />
  </button>
</template>

<style scoped>
.ws-status {
  position: relative;
}

.dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: var(--ak-danger);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--ak-danger) 18%, transparent);
}

.ws-status.is-connected .dot {
  background: var(--ak-success);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--ak-success) 18%, transparent);
}
</style>
