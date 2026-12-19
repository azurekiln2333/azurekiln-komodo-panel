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
    <ul class="summary-list">
      <li><span class="status-dot is-good" /> {{ t("Ok") }}: {{ summary?.ok ?? 0 }}</li>
      <li><span class="status-dot is-warning" /> {{ t("Syncing") }}: {{ summary?.syncing ?? 0 }}</li>
      <li><span class="status-dot is-neutral" /> {{ t("Pending") }}: {{ summary?.pending ?? 0 }}</li>
      <li><span class="status-dot is-critical" /> {{ t("Failed") }}: {{ summary?.failed ?? 0 }}</li>
      <li><span class="status-dot is-unknown" /> {{ t("Unknown") }}: {{ summary?.unknown ?? 0 }}</li>
    </ul>
  </Card>
</template>
