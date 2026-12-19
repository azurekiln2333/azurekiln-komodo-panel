<script setup lang="ts">
import { computed } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { StatusBadge, type StatusTone } from "@/ui";

const props = defineProps<{ level?: Types.SeverityLevel }>();
const { t } = useI18n();

const intent = computed<"Good" | "Warning" | "Critical" | "None">(() => {
  switch (props.level) {
    case Types.SeverityLevel.Ok:
      return "Good";
    case Types.SeverityLevel.Warning:
      return "Warning";
    case Types.SeverityLevel.Critical:
      return "Critical";
    default:
      return "None";
  }
});

const tone = computed<StatusTone>(() => {
  switch (intent.value) {
    case "Good":
      return "running";
    case "Warning":
      return "warning";
    case "Critical":
      return "error";
    default:
      return "unknown";
  }
});

const label = computed(() => {
  switch (props.level) {
    case Types.SeverityLevel.Ok:
      return t("alerts.levelOk");
    case Types.SeverityLevel.Warning:
      return t("alerts.levelWarning");
    case Types.SeverityLevel.Critical:
      return t("alerts.levelCritical");
    default:
      return "";
  }
});
</script>

<template>
  <StatusBadge v-if="props.level" :tone="tone" :label="label" />
</template>
