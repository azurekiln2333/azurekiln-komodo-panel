/**
 * Refresh the sync's pending cache (`RefreshResourceSyncPending`).
 */
<script setup lang="ts">
import { useI18n } from "@/i18n";
import { useInvalidate, useWrite } from "@/lib/hooks";
import { Button } from "@/ui";

const props = defineProps<{ id: string }>();
const { t } = useI18n();

const invalidate = useInvalidate();
const { mutate, isPending } = useWrite("RefreshResourceSyncPending", {
  onSuccess: () => invalidate(["GetResourceSync"], ["ListResourceSyncs"]),
});
</script>

<template>
  <Button
    variant="default"
    :loading="isPending"
    :disabled="isPending"
    @click="mutate({ sync: props.id })"
  >
    {{ t("Refresh") }}
  </Button>
</template>

