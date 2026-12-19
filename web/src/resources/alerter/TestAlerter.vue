/**
 * `TestAlerter` execution: sends the "Test" alert to this one Alerter.
 *
 * Ported from `resources/alerter/index.tsx`. A test alert reaches the
 * tested Alerter whatever its endpoint filter, so no confirm text is
 * needed: the two-click confirm guards it.
 */
<script setup lang="ts">
import { useI18n } from "@/i18n";
import { useExecute, useInvalidate } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button } from "@/ui";
import { useAlerter } from "./index";

const props = defineProps<{ id: string }>();
const { t } = useI18n();

const alerter = useAlerter(props.id);
const invalidate = useInvalidate();
const { mutate, isPending } = useExecute("TestAlerter", {
  onSuccess: () => {
    invalidate(["ListUpdates"], ["GetAlerter"]);
    toast(t("Test alert sent."), "success");
  },
});
</script>

<template>
  <Button
    v-if="alerter"
    variant="default"
    :loading="isPending"
    :disabled="isPending"
    @click="mutate({ alerter: props.id })"
  >
    {{ t("Test Alerter") }}
  </Button>
</template>

