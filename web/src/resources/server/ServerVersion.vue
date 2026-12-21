<script setup lang="ts">
/**
 * The Periphery version of a Server, next to a check / warning glyph, with
 * the explanation on hover.
 *
 * A Periphery that predates a field in Core's types reports an empty
 * version; that is "unknown", not "mismatched", and the two need different
 * glyphs or every upgraded Server looks broken.
 */
import { computed } from "vue";
import { Types } from "@/api/komodo-client";
import { useRead } from "@/lib/hooks";
import { serverVersionMismatch } from "@/lib/server-version";
import { useServer } from "./hooks";
import { tr } from "./labels";

const props = defineProps<{ id: string }>();

const coreVersion = useRead("GetVersion", {}).data;
const server = useServer(() => props.id);

const version = computed(() => server.value?.info.version);
const mismatch = computed(() =>
  serverVersionMismatch(coreVersion.value?.version, version.value),
);
const disabled = computed(
  () => server.value?.info.state === Types.ServerState.Disabled,
);

const glyph = computed(() =>
  !version.value ? "unknown" : mismatch.value ? "warning" : "ok",
);

const explanation = computed(() => {
  if (disabled.value) return tr("docker.versionDisabled");
  if (!version.value) return tr("docker.versionUnknown");
  if (mismatch.value) {
    return tr("docker.versionMismatch", {
      server: version.value,
      core: coreVersion.value?.version ?? "?",
    });
  }
  return tr("docker.versionMatch");
});
</script>

<template>
  <span class="server-version" :class="glyph">
    <svg
      class="ak-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path v-if="glyph === 'ok'" d="m5 13 4 4L19 7" />
      <template v-else-if="glyph === 'warning'">
        <path d="M12 9v4m0 4h.01" />
        <circle cx="12" cy="12" r="9" />
      </template>
      <template v-else>
        <circle cx="12" cy="12" r="9" />
        <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3V13m0 3h.01" />
      </template>
    </svg>
    <span class="server-version-text">{{ version ?? tr("common.unknown") }}</span>
    <span class="server-version-tip">{{ explanation }}</span>
  </span>
</template>

<style scoped>
.server-version {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: default;
}

.server-version.ok .ak-icon {
  color: var(--ok);
}

.server-version.warning .ak-icon {
  color: var(--warn);
}

.server-version.unknown .ak-icon {
  color: var(--faint);
}

.server-version-text {
  font-family: var(--mono);
  font-size: 12px;
  white-space: nowrap;
}

.server-version-tip {
  position: absolute;
  bottom: calc(100% + 6px);
  left: 0;
  z-index: 35;
  display: none;
  width: max-content;
  max-width: 280px;
  padding: 6px 9px;
  font-size: 12px;
  color: var(--text-2);
  background: var(--panel);
  border: 1px solid var(--border-strong);
  border-radius: 8px;
}

.server-version:hover .server-version-tip,
.server-version:focus-within .server-version-tip {
  display: block;
}
</style>
