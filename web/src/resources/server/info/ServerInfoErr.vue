<script setup lang="ts">
/**
 * The Server's last connection error (`info.err`), when it has one.
 *
 * Mirrors `Info.Err` from `komodo-main/ui/src/resources/server/index.tsx`:
 * the badge shows a warning glyph and the error message; the full error
 * and its trace are in the popover. An `Ok` Server whose Docker could not
 * be listed also carries an `err` and gets the same badge.
 */
import { computed, ref } from "vue";
import { TriangleAlert } from "lucide-vue-next";
import { useServer } from "../hooks";

const props = defineProps<{ id: string }>();

const server = useServer(() => props.id);
const err = computed(() => server.value?.info.err);

const open = ref(false);
</script>

<template>
  <span
    v-if="err"
    class="server-info-badge server-info-dirty"
    tabindex="0"
    role="status"
    @mouseenter="open = true"
    @mouseleave="open = false"
    @focusin="open = true"
    @focusout="open = false"
  >
    <TriangleAlert :size="14" aria-hidden="true" />
    <span class="server-info-error">{{ err.error }}</span>

    <span v-if="open" class="server-info-pop" role="tooltip">
      <pre class="server-info-error-full">{{ err.error }}</pre>
      <pre v-if="err.trace?.length" class="server-info-trace">{{ err.trace.join("\n") }}</pre>
    </span>
  </span>
</template>

<style scoped>
.server-info-badge {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 260px;
  font-size: 12px;
  outline: none;
}

.server-info-dirty {
  color: var(--warn);
}

.server-info-error {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.server-info-pop {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 35;
  display: grid;
  gap: 6px;
  width: min(420px, 80vw);
  padding: 10px;
  color: var(--text);
  background: var(--panel);
  border: 1px solid var(--border-strong);
  border-radius: 8px;
}

.server-info-error-full,
.server-info-trace {
  margin: 0;
  overflow: auto;
  max-height: 200px;
  font-family: var(--mono);
  font-size: 11px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.server-info-trace {
  color: var(--muted);
}
</style>
