/**
 * Per-row enable switch of the Schedules page.
 *
 * Writes `schedule_enabled` through the target's own Update action
 * (UpdateProcedure / UpdateAction), gated by Write on that target.
 * A component of its own because both the permission and the write
 * belong to the row's target, not to the Schedules page.
 */
<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { usePermissions, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Switch } from "@/ui";
import { Types } from "@/api/komodo-client";

const props = defineProps<{
  type: Types.ResourceTarget["type"];
  targetId: string;
  enabled: boolean;
}>();
const { t } = useI18n();

const permissions = usePermissions({ type: props.type as any, id: props.targetId });
const canWrite = computed(() => permissions.value.canWrite);

/** Only Actions and Procedures carry a schedule. */
const updateType = props.type === "Procedure" ? "UpdateProcedure" : "UpdateAction";

const { mutate } = useWrite(updateType as any, {
  onSuccess: () => {
    toast(t("Updated Schedule enabled."), "success");
  },
});

function onToggle(value: boolean) {
  if (!canWrite.value) return;
  mutate({ id: props.targetId, config: { schedule_enabled: value } } as any);
}
</script>

<template>
  <Switch
    :model-value="enabled"
    :disabled="!canWrite"
    :label="t('Enabled')"
    @update:model-value="onToggle"
  />
</template>
