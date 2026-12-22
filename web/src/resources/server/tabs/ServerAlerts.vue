<script setup lang="ts">
/**
 * Alerts raised on this Server.
 *
 * The alert list is queried by target rather than by Core's `ListAlerts`
 * `query`, because `alert-list` already owns its own paging: passing a
 * Mongo query would filter *after* paging and hide older rows. Filtering on
 * the resolved page keeps every alert of the Server visible.
 */
import { computed } from "vue";
import { RouterLink } from "vue-router";
import type { Types } from "@/api/komodo-client";
import { useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { EmptyState, SectionCard } from "@/ui";
import AlertCard from "@/components/alerts/AlertCard.vue";

const props = defineProps<{ id: string }>();

const { t } = useI18n();

const alerts = useRead(
  "ListAlerts",
  () => ({ query: { target: { type: "Server", id: props.id } } }),
  { refetchInterval: 30_000 },
);

const rows = computed<Types.Alert[]>(() => alerts.data.value?.alerts ?? []);

const open = computed(() => rows.value.filter((alert) => !alert.resolved));
const resolved = computed(() => rows.value.filter((alert) => alert.resolved));
</script>

<template>
  <SectionCard :title="t('alerts.title')" :loading="alerts.isPending.value">
    <template #actions>
      <RouterLink
        class="ak-btn is-sm is-ghost"
        :to="`/alerts?type=Server&id=${props.id}`"
      >
        {{ t("common.viewAll") }}
      </RouterLink>
    </template>

    <EmptyState
      v-if="alerts.data.value && !rows.length"
      :title="t('alerts.noAlerts')"
      compact
    />

    <template v-else>
      <div v-if="open.length" class="alert-group">
        <h4 class="alert-group-title">{{ t('alerts.open') }}</h4>
        <AlertCard
          v-for="alert in open"
          :key="alert._id?.$oid"
          :alert="alert"
          :large="true"
          accent
        />
      </div>

      <div v-if="resolved.length" class="alert-group">
        <h4 class="alert-group-title">{{ t('alerts.resolved') }}</h4>
        <AlertCard
          v-for="alert in resolved"
          :key="alert._id?.$oid"
          :alert="alert"
          :large="true"
        />
      </div>
    </template>
  </SectionCard>
</template>

<style scoped>
.alert-group {
  display: grid;
  gap: 6px;
}

.alert-group + .alert-group {
  margin-top: 16px;
}

.alert-group-title {
  margin: 0;
  color: var(--muted);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
</style>
