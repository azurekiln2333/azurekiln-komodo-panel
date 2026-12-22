<script setup lang="ts">
/**
 * The published ports of one container, grouped into consecutive host-port
 * ranges.
 *
 * A container publishing 8080..8090 collapses into one chip instead of
 * drowning the table. Hovering a chip lists every mapping behind it and,
 * when the Server has an address, the chip links to the first published
 * port on that host.
 */
import { computed, ref } from "vue";
import type { Types } from "@/api/komodo-client";
import { fmtPortMount } from "@/lib/formatting";
import { useServerAddress } from "@/resources/server/hooks";
import { useI18n } from "@/i18n";

const props = defineProps<{
  ports: Types.Port[];
  serverId: string | undefined;
}>();

const { t } = useI18n();

const address = useServerAddress(() => props.serverId);

interface PortGroup {
  /** Every host port of the range, ascending. */
  hostPorts: number[];
  /** Every mapping published across the range. */
  ports: Types.Port[];
}

const byHostPort = computed(() => {
  const map = new Map<number, Types.Port[]>();
  for (const port of props.ports ?? []) {
    const host = port.PublicPort;
    if (typeof host !== "number" || Number.isNaN(host)) continue;
    const bucket = map.get(host) ?? [];
    bucket.push(port);
    map.set(host, bucket);
  }
  return map;
});

/** Consecutive host ports collapsed into ranges. */
const groups = computed<PortGroup[]>(() => {
  const hostPorts = [...byHostPort.value.keys()].sort((a, b) => a - b);
  const result: PortGroup[] = [];
  for (const hostPort of hostPorts) {
    const last = result[result.length - 1];
    if (last && hostPort === last.hostPorts[last.hostPorts.length - 1] + 1) {
      last.hostPorts.push(hostPort);
      last.ports.push(...(byHostPort.value.get(hostPort) ?? []));
    } else {
      result.push({
        hostPorts: [hostPort],
        ports: [...(byHostPort.value.get(hostPort) ?? [])],
      });
    }
  }
  return result;
});

/** Ports with no host binding: shown plain, with no link. */
const unmapped = computed(() =>
  (props.ports ?? []).filter(
    (port) =>
      typeof port.PublicPort !== "number" || Number.isNaN(port.PublicPort),
  ),
);

function groupText(group: PortGroup): string {
  const first = group.hostPorts[0];
  const last = group.hostPorts[group.hostPorts.length - 1];
  return first === last ? String(first) : `${first}-${last}`;
}

function linkFor(group: PortGroup): string | undefined {
  const host = address.value;
  if (!host) return undefined;
  if (group.hostPorts[0] === 443 && host.protocol === "https:") {
    return `https://${host.hostname}`;
  }
  return `http://${host.hostname}:${group.hostPorts[0]}`;
}

const hovered = ref<PortGroup | null>(null);
</script>

<template>
  <div v-if="groups.length || unmapped.length" class="port-list">
    <template v-for="group in groups" :key="group.hostPorts[0]">
      <a
        v-if="linkFor(group)"
        class="port-chip"
        :href="linkFor(group)"
        target="_blank"
        rel="noreferrer noopener"
        :title="group.ports.map(fmtPortMount).join(', ')"
        @mouseenter="hovered = group"
        @mouseleave="hovered = null"
      >
        <svg
          class="ak-icon ak-icon-sm"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <rect x="4" y="9" width="16" height="6" rx="1.5" />
          <path d="M8 9V7M12 9V7M16 9V7M8 15v2M12 15v2M16 15v2" />
        </svg>
        {{ groupText(group) }}
      </a>
      <span
        v-else
        class="port-chip"
        :title="group.ports.map(fmtPortMount).join(', ')"
        @mouseenter="hovered = group"
        @mouseleave="hovered = null"
      >
        <svg
          class="ak-icon ak-icon-sm"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.8"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <rect x="4" y="9" width="16" height="6" rx="1.5" />
          <path d="M8 9V7M12 9V7M16 9V7M8 15v2M12 15v2M16 15v2" />
        </svg>
        {{ groupText(group) }}
      </span>
    </template>

    <span
      v-for="(port, index) in unmapped"
      :key="`u-${index}`"
      class="port-chip"
      :title="fmtPortMount(port)"
    >
      {{ fmtPortMount(port) }}
    </span>

    <div v-if="hovered" class="port-hover" role="tooltip">
      <strong>
        {{
          hovered.ports.length === 1
            ? t("docker.portCountOne")
            : t("docker.portCount", { count: hovered.ports.length })
        }}
      </strong>
      <span
        v-for="(port, index) in hovered.ports.slice(0, 10)"
        :key="index"
        class="port-hover-row"
      >
        {{ fmtPortMount(port) }}
      </span>
      <span v-if="hovered.ports.length > 10" class="port-hover-more">
        {{ t("docker.morePorts", { count: hovered.ports.length - 10 }) }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.port-list {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: 100%;
}

.port-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  padding: 1px 8px;
  overflow-wrap: anywhere;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--text-2);
  background: var(--panel-3);
  border: 1px solid var(--border);
  border-radius: 999px;
  text-decoration: none;
}

a.port-chip:hover {
  color: var(--accent);
  border-color: var(--accent);
}

.port-hover {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 30;
  display: grid;
  gap: 2px;
  min-width: 180px;
  padding: 8px 10px;
  background: var(--panel);
  border: 1px solid var(--border-strong);
  border-radius: 8px;
  font-size: 12px;
}

.port-hover-row {
  font-family: var(--mono);
  color: var(--text-2);
}

.port-hover-more {
  color: var(--muted);
}
</style>
