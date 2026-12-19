<script setup lang="ts">
/**
 * Status chip for an Update row / detail.
 *
 * Maps the three UpdateStatus values plus the no-op / success / failure
 * outcome onto the AzureKiln StatusBadge tones, and localises every label
 * through `useI18n().t`.
 */
import { computed } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import StatusBadge, { type StatusTone } from "@/ui/StatusBadge.vue";

const props = withDefaults(
  defineProps<{
    status?: Types.UpdateStatus;
    success?: boolean;
    noOp?: boolean;
    /** Hide the leading dot (used inline in dense rows). */
    hideDot?: boolean;
  }>(),
  { status: undefined, success: false, noOp: false, hideDot: false },
);

const { t } = useI18n();

interface Resolved {
  tone: StatusTone;
  label: string;
}

const resolved = computed<Resolved>(() => {
  const { status, success, noOp } = props;
  if (status === Types.UpdateStatus.Complete) {
    if (noOp) return { tone: "idle", label: t("updates.noOp") };
    if (success) return { tone: "running", label: t("updates.success") };
    return { tone: "error", label: t("updates.failed") };
  }
  if (status === Types.UpdateStatus.InProgress) {
    return { tone: "building", label: t("updates.inProgress") };
  }
  if (status === Types.UpdateStatus.Queued) {
    return { tone: "building", label: t("updates.queued") };
  }
  return { tone: "unknown", label: t("updates.processing") };
});
</script>

<template>
  <StatusBadge :label="resolved.label" :tone="resolved.tone" :dot="!props.hideDot" />
</template>
