<script setup lang="ts">
/**
 * "You have no resources yet" onboarding card.
 *
 * Shown at the top of both Dashboard modes. Admins get the create-a-server
 * pointer; everyone else is told to ask an admin, matching Komodo's wording
 * split on `user.admin`.
 *
 * The banner only renders once every summary endpoint has resolved and the
 * grand total across all resource types is zero, so it never flashes while
 * the summaries are still loading.
 */
import { computed } from "vue";
import { Info } from "lucide-vue-next";
import { useRead, useUser } from "@/lib/hooks";
import { useI18n } from "@/i18n";

const { t } = useI18n();

const user = useUser().data;
const isAdmin = computed(() => !!user.value?.admin);

/** The lightweight per-type summaries (already cached by the dashboard). */
const summaryReads = [
  useRead("GetServersSummary", {}, { refetchInterval: 10_000 }).data,
  useRead("GetSwarmsSummary", {}, { refetchInterval: 10_000 }).data,
  useRead("GetStacksSummary", {}, { refetchInterval: 10_000 }).data,
  useRead("GetDeploymentsSummary", {}, { refetchInterval: 10_000 }).data,
  useRead("GetBuildsSummary", {}, { refetchInterval: 10_000 }).data,
  useRead("GetReposSummary", {}, { refetchInterval: 10_000 }).data,
  useRead("GetProceduresSummary", {}, { refetchInterval: 10_000 }).data,
  useRead("GetActionsSummary", {}, { refetchInterval: 10_000 }).data,
  useRead("GetResourceSyncsSummary", {}, { refetchInterval: 10_000 }).data,
  useRead("GetBuildersSummary", {}, { refetchInterval: 10_000 }).data,
  useRead("GetAlertersSummary", {}, { refetchInterval: 10_000 }).data,
];

const allResolved = computed(() =>
  summaryReads.every((summary) => summary.value !== undefined),
);

const totalResources = computed(() =>
  summaryReads.reduce(
    (sum, summary) => sum + Number(summary.value?.total ?? 0),
    0,
  ),
);

const showBanner = computed(() => allResolved.value && totalResources.value === 0);
</script>

<template>
  <div v-if="showBanner" class="dashboard-no-resources" role="status">
    <Info :size="16" aria-hidden="true" />
    <p>
      <strong>{{ t("dashboard.noResources") }}</strong>
      {{
        isAdmin
          ? t("dashboard.noResourcesHint")
          : t("dashboard.noResourcesHint")
      }}
    </p>
  </div>
</template>

<style scoped>
.dashboard-no-resources {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: var(--panel-2);
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.6;
}

.dashboard-no-resources svg {
  flex: none;
  margin-top: 2px;
  color: var(--muted);
}

.dashboard-no-resources p {
  margin: 0;
  min-width: 0;
}

.dashboard-no-resources strong {
  color: var(--text);
  font-weight: 650;
}
</style>
