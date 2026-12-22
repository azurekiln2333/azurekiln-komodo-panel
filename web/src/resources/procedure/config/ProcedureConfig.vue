<template>
  <div class="procedure-config ak-config-layout">
    <template v-if="config">
      <CfgShell
        :dirty="dirty"
        :saving="saving"
        :disabled="disabled"
        @save="save"
        @reset="reset"
      >
        <!-- Stages -->
        <CfgGroup
          :label="t('resources.procedure.stages')"
          :description="t('resources.procedure.stagesDescription')"
        >
          <ProcedureStageExecutions
            :stages="stages"
            :disabled="disabled"
            @update:stages="(next: Types.ProcedureStage[]) => set({ stages: next })"
          />
        </CfgGroup>

        <!-- Failure alert -->
        <CfgGroup label-hidden>
          <CfgRow :description="t('resources.common.failureAlert')">
            <CfgSwitch
              :model-value="failureAlert"
              :label="t('resources.common.failureAlert')"
              :disabled="disabled"
              @update:model-value="(v: boolean) => set({ failure_alert: v })"
            />
          </CfgRow>
        </CfgGroup>

        <!-- Schedule -->
        <CfgGroup
          :label="t('resources.common.schedule')"
          :description="t('resources.procedure.scheduleDescription')"
        >
          <CfgRow :description="t('resources.procedure.scheduleDescription')">
            <CfgSwitch
              :model-value="scheduleEnabled"
              :label="t('resources.common.enabled')"
              :disabled="disabled || !schedule"
              @update:model-value="(v: boolean) => set({ schedule_enabled: v })"
            />
          </CfgRow>
          <CfgRow
            :label="t('resources.common.schedule')"
            :description="t('resources.procedure.scheduleDescription')"
          >
            <CfgSelect
              :model-value="scheduleFormat"
              :options="formatOptions"
              :disabled="disabled"
              @update:model-value="(v: string) => set({ schedule_format: v as Types.ScheduleFormat })"
            />
          </CfgRow>
          <CfgRow :label="t('resources.common.schedule')">
            <CfgInput
              :model-value="schedule"
              :placeholder="schedulePlaceholder(scheduleIsCron({ schedule_format: scheduleFormat }))"
              :disabled="disabled"
              @update:model-value="(v: string) => set({ schedule: v })"
            />
          </CfgRow>
          <CfgRow :label="t('resources.common.timezone')">
            <TimezoneSelector
              :timezone="scheduleTimezone"
              :disabled="disabled"
              @update:timezone="(v: string) => set({ schedule_timezone: v })"
            />
          </CfgRow>
          <CfgRow :description="t('resources.procedure.scheduleDescription')">
            <CfgSwitch
              :model-value="scheduleAlert"
              :label="t('resources.procedure.alert')"
              :disabled="disabled"
              @update:model-value="(v: boolean) => set({ schedule_alert: v })"
            />
          </CfgRow>
        </CfgGroup>

        <!-- Webhooks -->
        <CfgGroup
          :label="t('resources.common.webhooks')"
          :description="webhookDescription"
        >
          <WebhookSection
            resource="procedure"
            :id="props.id"
            :name="(procedure as Types.Procedure | undefined)?.name"
            :id-or-name="idOrName"
            :integration="integration"
            :branch="branch"
            :webhook-enabled="webhookEnabled"
            :webhook-secret="webhookSecret"
            :disabled="disabled"
            @update:branch="(v: string) => (branch = v)"
            @update:webhook-enabled="(v: boolean) => set({ webhook_enabled: v })"
            @update:webhook-secret="(v: string) => set({ webhook_secret: v })"
            @update:id-or-name="(v: 'Id' | 'Name') => (idOrName = v)"
            @update:integration="(v: 'Github' | 'Gitlab') => (integration = v)"
          />
        </CfgGroup>
      </CfgShell>
    </template>

    <p v-else class="ak-muted">{{ t("resources.common.loading") }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import type { Types } from "@/api/komodo-client";
import { useConfigCanWrite, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import TimezoneSelector from "@/components/common/TimezoneSelector.vue";
import WebhookSection from "@/components/common/WebhookSection.vue";
import CfgShell from "@/resources/build/CfgShell.vue";
import CfgGroup from "@/resources/build/CfgGroup.vue";
import CfgRow from "@/resources/build/CfgRow.vue";
import CfgInput from "@/resources/build/CfgInput.vue";
import CfgSelect from "@/resources/build/CfgSelect.vue";
import CfgSwitch from "@/resources/build/CfgSwitch.vue";
import { useFullProcedure } from "../index";
import { useDraft } from "../use-draft";
import { useResourceT } from "../resource-kit";
import { scheduleIsCron, schedulePlaceholder } from "../procedure-lib";
import ProcedureStageExecutions from "./ProcedureStageExecutions.vue";

/**
 * The Procedure Config tab: the stage list, the failure alert switch, the
 * schedule (English or CRON expression, timezone, schedule alert) and the
 * run webhook (url + integration + id-or-name, branch filter, enabled,
 * secret).
 *
 * Every change lands in the per-user draft (`UpdateProcedure` sends only
 * the changed fields), so the page is safe to leave and come back to.
 */
const props = defineProps<{ id: string }>();
const t = useResourceT();

const procedure = useFullProcedure(props.id);
const config = computed(
  () => (procedure.value as Types.Procedure | undefined)?.config,
);
const canWrite = useConfigCanWrite({ type: "Procedure", id: props.id });
const disabled = computed(() => !canWrite.value);

const {
  value: update,
  set: setUpdate,
  reset: resetDraft,
  dirty,
} = useDraft<Partial<Types.ProcedureConfig>>({
  key: `procedure-${props.id}-update-v1`,
  defaultValue: {},
  readOnly: disabled,
});

const { mutateAsync, isPending: saving } = useWrite("UpdateProcedure", {
  onSuccess: () => {
    toast(t("resources.common.saved"), "success");
  },
});

// The draft is per-user; reset it once the save answered so the page
// shows the config Core sent back.
const branch = ref("main");
const idOrName = ref<"Id" | "Name">("Id");
const integration = ref<"Github" | "Gitlab">("Github");

function set(patch: Partial<Types.ProcedureConfig>) {
  setUpdate({ ...update.value, ...patch });
}

function reset() {
  resetDraft();
}

async function save() {
  if (!dirty.value || disabled.value) return;
  await mutateAsync({ id: props.id, config: update.value });
  resetDraft();
}

const stages = computed<Types.ProcedureStage[]>(
  () => update.value.stages ?? config.value?.stages ?? [],
);
const failureAlert = computed(
  () => update.value.failure_alert ?? config.value?.failure_alert ?? false,
);
const scheduleEnabled = computed(
  () =>
    update.value.schedule_enabled ?? config.value?.schedule_enabled ?? false,
);
const scheduleFormat = computed<Types.ScheduleFormat>(
  () =>
    update.value.schedule_format ??
    config.value?.schedule_format ??
    ("English" as Types.ScheduleFormat),
);
const schedule = computed(
  () => update.value.schedule ?? config.value?.schedule ?? "",
);
const scheduleTimezone = computed(
  () => update.value.schedule_timezone ?? config.value?.schedule_timezone ?? "",
);
const scheduleAlert = computed(
  () => update.value.schedule_alert ?? config.value?.schedule_alert ?? false,
);
const webhookEnabled = computed(
  () => update.value.webhook_enabled ?? config.value?.webhook_enabled ?? false,
);
const webhookSecret = computed(
  () => update.value.webhook_secret ?? config.value?.webhook_secret ?? "",
);
const webhookDescription = computed(() =>
  t("resources.procedure.webhookDescription", {
    integration: integration.value,
  }),
);

const formatOptions = computed(() => [
  { value: "English", label: t("resources.common.schedule") + " (English)" },
  { value: "Cron", label: t("resources.common.schedule") + " (CRON)" },
]);
</script>

<style scoped>
.procedure-config {
  min-width: 0;
}
</style>
