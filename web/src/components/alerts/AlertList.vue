<script setup lang="ts">
import { computed } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import { useRouter } from "vue-router";
import AlertCard from "./AlertCard.vue";

const props = defineProps<{
  query?: Types.ListAlerts["query"];
  max?: number;
  showAllLink?: string;
  large?: boolean;
}>();

const { t } = useI18n();
const router = useRouter();

const alerts = useRead("ListAlerts", { query: props.query }).data;
const visible = computed(() => (alerts.value?.alerts ?? []).slice(0, props.max));

function showAll() {
  if (props.showAllLink) router.push(props.showAllLink);
}
</script>

<template>
  <div class="alert-list">
    <AlertCard
      v-for="(alert, index) in visible"
      :key="alert._id?.$oid"
      :alert="alert"
      :accent="index % 2 === 0"
      :large="props.large"
    />
    <div v-if="!visible.length" class="ak-muted ak-small alert-list-empty">{{ t("alerts.noAlerts") }}</div>
    <button v-if="props.showAllLink" type="button" class="ak-btn is-block" @click="showAll">
      {{ t("common.showAll") }}
    </button>
  </div>
</template>

<style scoped>
.alert-list { display: grid; gap: 0; overflow: auto; }
.alert-list-empty { padding: 12px 14px; }
</style>
