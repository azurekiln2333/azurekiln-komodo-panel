<script setup lang="ts">
import { computed } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";

const props = defineProps<{ config?: Types.UserConfig }>();
const { t } = useI18n();

const label = computed(() => {
  switch (props.config?.type) {
    case "Local":
      return t("users.typeLocal");
    case "Service":
      return t("users.typeService");
    case "External":
      return t("users.typeExternal");
    case "Workload":
      return t("users.typeWorkload");
    default:
      return t("common.unknown");
  }
});

const tone = computed(() => {
  switch (props.config?.type) {
    case "Service":
      return "is-primary";
    case "External":
      return "is-success";
    case "Workload":
      return "is-warning";
    default:
      return "";
  }
});
</script>

<template>
  <span class="ak-badge" :class="tone">{{ label }}</span>
</template>
