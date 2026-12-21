/**
 * Resource Sync summary cards for the dashboard (`GetResourceSyncsSummary`).
 */
<script setup lang="ts">
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import { Card } from "@/ui";

const { t } = useI18n();
const summary = useRead("GetResourceSyncsSummary", {}, { refetchInterval: 10_000 }).data.value;
</script>

<template>
  <Card :title="t('Resource Syncs')" intent="neutral">
    <ul class="ak-summary" style="margin: 0; padding: 0; list-style: none">
      <li class="ak-summary-item">
        <span class="ak-summary-key"><span class="ak-badge-dot is-success" /> {{ t("Ok") }}</span>
        <span class="ak-summary-val">{{ summary?.ok ?? 0 }}</span>
      </li>
      <li class="ak-summary-item">
        <span class="ak-summary-key"><span class="ak-badge-dot is-warning" /> {{ t("Syncing") }}</span>
        <span class="ak-summary-val">{{ summary?.syncing ?? 0 }}</span>
      </li>
      <li class="ak-summary-item">
        <span class="ak-summary-key"><span class="ak-badge-dot" /> {{ t("Pending") }}</span>
        <span class="ak-summary-val">{{ summary?.pending ?? 0 }}</span>
      </li>
      <li class="ak-summary-item">
        <span class="ak-summary-key"><span class="ak-badge-dot is-danger" /> {{ t("Failed") }}</span>
        <span class="ak-summary-val">{{ summary?.failed ?? 0 }}</span>
      </li>
      <li class="ak-summary-item">
        <span class="ak-summary-key"><span class="ak-badge-dot" /> {{ t("Unknown") }}</span>
        <span class="ak-summary-val">{{ summary?.unknown ?? 0 }}</span>
      </li>
    </ul>
  </Card>
</template>
