<script setup lang="ts">
/**
 * Resource / execution status chip.
 *
 * Every Komodo status string maps onto one of five visual intentions rather
 * than getting its own colour, so the palette stays small and readable in both
 * themes. The dot carries the colour too, so the chip survives greyscale.
 */
import { computed } from "vue";

export type StatusTone =
  | "running"
  | "idle"
  | "building"
  | "error"
  | "warning"
  | "unknown";

const props = withDefaults(
  defineProps<{
    /** Already-translated label. */
    label: string;
    tone?: StatusTone;
    /** Draw the leading dot. */
    dot?: boolean;
  }>(),
  { tone: "unknown", dot: true },
);

/** Komodo's status strings, lowercased, to a visual intention. */
const STATUS_TONES: Record<string, StatusTone> = {
  running: "running",
  healthy: "running",
  ok: "running",
  completed: "running",
  complete: "running",
  success: "running",
  succeeded: "running",
  synced: "running",
  uptodate: "running",
  "up-to-date": "running",
  active: "running",
  created: "idle",
  stopped: "idle",
  paused: "idle",
  idle: "idle",
  inactive: "idle",
  offline: "error",
  unreachable: "error",
  "not-ok": "error",
  error: "error",
  errored: "error",
  failed: "error",
  failure: "error",
  unhealthy: "error",
  unavailable: "error",
  unknown: "unknown",
  none: "unknown",
  notfound: "unknown",
  "not-found": "unknown",
  starting: "building",
  restarting: "building",
  building: "building",
  deploying: "building",
  pending: "building",
  queued: "building",
  "running-update": "building",
  waiting: "building",
  restart: "warning",
  warning: "warning",
  warn: "warning",
  degraded: "warning",
  outdated: "warning",
};

const resolvedTone = computed<StatusTone>(() => {
  if (props.tone !== "unknown") return props.tone;
  const key = props.label.trim().toLowerCase().replace(/\s+/g, "-");
  return STATUS_TONES[key] ?? "unknown";
});

const TONE_CLASS: Record<StatusTone, string> = {
  running: "is-success",
  building: "is-primary",
  warning: "is-warning",
  error: "is-danger",
  idle: "",
  unknown: "",
};
</script>

<template>
  <span class="ak-badge" :class="TONE_CLASS[resolvedTone]">
    <span v-if="dot" class="ak-badge-dot" aria-hidden="true" />
    <slot>{{ label }}</slot>
  </span>
</template>
