<script setup lang="ts">
/**
 * Labelled metric bar (CPU %, RAM, disk, container counts).
 *
 * `percent` drives the fill; the tone follows an explicit threshold unless the
 * caller pins `tone`, which is what the server show-stats rows need (memory is
 * "warn" at 80%, but a disk that is merely 80% full is not the same alarm).
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";

const props = withDefaults(
  defineProps<{
    label: string;
    /** 0-100; omit to render the bar as a plain readout. */
    percent?: number;
    /** Right-hand text; defaults to `percent` rounded. */
    value?: string;
    /** Secondary line under the label. */
    sub?: string;
    tone?: "auto" | "ok" | "accent" | "warn" | "danger";
    /** Percent at which "auto" turns warn, then danger. */
    warnAt?: number;
    dangerAt?: number;
  }>(),
  { tone: "auto", warnAt: 75, dangerAt: 90 },
);

const { t } = useI18n();

const clamped = computed(() =>
  props.percent == null ? undefined : Math.min(100, Math.max(0, props.percent)),
);

const resolvedTone = computed(() => {
  if (props.tone !== "auto") return props.tone;
  const p = clamped.value;
  if (p == null) return "accent";
  if (p >= props.dangerAt) return "danger";
  if (p >= props.warnAt) return "warn";
  return "ok";
});

const valueText = computed(() => {
  if (props.value) return props.value;
  if (clamped.value == null) return t("common.unavailable");
  return `${clamped.value.toFixed(1)}%`;
});

const PROGRESS_CLASS: Record<string, string> = {
  ok: "is-success",
  accent: "",
  warn: "is-warning",
  danger: "is-danger",
};
</script>

<template>
  <div class="ak-meter">
    <div class="ak-meter-head">
      <span class="ak-meter-label">
        <slot name="icon" />
        {{ label }}
      </span>
      <span class="ak-meter-value">{{ valueText }}</span>
    </div>

    <div
      v-if="clamped != null"
      class="ak-progress"
      :class="PROGRESS_CLASS[resolvedTone]"
      role="progressbar"
      :aria-valuenow="Math.round(clamped)"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-label="label"
    >
      <i :style="{ width: `${clamped}%` }" />
    </div>

    <span v-if="sub" class="ak-meter-sub">{{ sub }}</span>
  </div>
</template>
