<script setup lang="ts">
/**
 * Alerts raised for this Deployment (`ListAlerts` filtered by the
 * `Deployment` target), rendered through the shared `AlertCard`.
 */
import { computed } from "vue";
import { Bell } from "lucide-vue-next";
import type { Types } from "@/api/komodo-client";
import { useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { EmptyState } from "@/ui";
import AlertCard from "@/components/alerts/AlertCard.vue";

const props = defineProps<{ deploymentId: string }>();

const { t } = useI18n();

const alerts = useRead(
  "ListAlerts",
  () => ({
    query: {
      target: { type: "Deployment", id: props.deploymentId },
    },
  }),
  { enabled: computed(() => !!props.deploymentId), refetchInterval: 15_000 },
);

const list = computed<Types.Alert[]>(() => alerts.data.value?.alerts ?? []);
</script>

<template>
  <div class="deploy-alerts">
    <p v-if="alerts.isPending.value" class="small muted">{{ t("common.loading") }}</p>
    <EmptyState
      v-else-if="!list.length"
      :title="t('alerts.noAlerts')"
      :message="t('resources.common.noResources')"
    >
      <template #icon><Bell :size="20" /></template>
    </EmptyState>
    <div v-else class="deploy-alerts__list">
      <AlertCard v-for="(alert, index) in list" :key="alert._id?.$oid ?? index" :alert="alert" />
    </div>
  </div>
</template>

<style scoped>
.deploy-alerts {
  display: grid;
  gap: 10px;
  min-width: 0;
}
.deploy-alerts__list {
  display: grid;
  gap: 8px;
}
.small {
  font-size: 0.85rem;
}
.muted {
  color: var(--muted);
}
</style>
