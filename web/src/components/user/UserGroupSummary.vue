<script setup lang="ts">
import { computed } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";

const props = defineProps<{ group: Types.UserGroup }>();

const { t } = useI18n();

const memberCount = computed(() => {
  if (props.group.everyone) return t("settings.users.everyone");
  const count = props.group.users?.length ?? 0;
  return count === 1 ? t("users.oneMember") : t("users.memberCount", { count });
});
</script>

<template>
  <span class="ak-badge is-primary">{{ memberCount }}</span>
</template>
