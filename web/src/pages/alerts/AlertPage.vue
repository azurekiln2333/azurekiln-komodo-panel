<script setup lang="ts">
/**
 * Standalone alert detail page (`/alerts/:id`).
 *
 * Reads `GetAlert`, renders `AlertDetails` (which owns the `CloseAlert`
 * action), and guards the page while the read is pending or the alert
 * no longer exists — matching `komodo-main/ui/src/pages/alert.tsx`.
 */
import { computed } from "vue";
import { useI18n, tOr } from "@/i18n";
import { useRead, useSetTitle } from "@/lib/hooks";
import { PageFrame, PageGuard } from "@/ui";
import AlertDetails from "@/components/alerts/AlertDetails.vue";

const props = defineProps<{ id: string }>();
const { t } = useI18n();

useSetTitle("alerts.alert");

const alert = useRead("GetAlert", { id: props.id }, { refetchInterval: 10_000 });

const error = computed(() =>
  !alert.isPending.value && !alert.data.value
    ? tOr("alerts.notFound", "errors.notFound")
    : "",
);
</script>

<template>
  <PageFrame :title="t('alerts.alert')" :subtitle="t('alerts.details')">
    <PageGuard
      :loading="alert.isPending.value"
      :error="error"
      :retryable="!!error"
      @retry="alert.refetch"
    >
      <AlertDetails :alert-id="props.id" />
    </PageGuard>
  </PageFrame>
</template>
