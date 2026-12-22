<template>
  <div class="action-config ak-config-layout">
    <template v-if="config">
      <CfgShell
        :dirty="dirty"
        :saving="saving"
        :disabled="disabled"
        @save="save"
        @reset="reset"
      >
        <!-- Action file -->
        <CfgGroup
          :label="t('resources.action.file')"
          :description="t('resources.action.fileDescription')"
        >
          <div class="action-file-toolbar">
            <span class="ak-muted">{{ t("resources.action.docs") }}</span>
            <a
              v-for="api in ['read', 'execute', 'write']"
              :key="api"
              class="ak-link"
              :href="`https://docs.rs/komodo_client/latest/komodo_client/api/${api}/index.html`"
              target="_blank"
              rel="noreferrer noopener"
            >
              {{ api }}
            </a>
          </div>
          <CodeEditor
            :model-value="fileContents"
            language="typescript"
            :read-only="disabled"
            :height="420"
            @update:model-value="(v: string) => set({ file_contents: v })"
          />
          <ActionLastRun :id="props.id" />
        </CfgGroup>

        <!-- Arguments -->
        <CfgGroup
          :label="t('resources.action.arguments')"
          :description="t('resources.action.argumentsDescription')"
        >
          <div class="action-args-toolbar">
            <CfgSelect
              :model-value="argumentsFormat"
              :options="fileFormatOptions"
              :placeholder="t('resources.action.selectFormat')"
              :disabled="disabled"
              @update:model-value="(v: string) => set({ arguments_format: v as Types.FileFormat })"
            />
          </div>
          <CodeEditor
            :model-value="argumentsText"
            :language="fileFormatLanguage(argumentsFormat as Types.FileFormat)"
            :read-only="disabled"
            :height="260"
            @update:model-value="(v: string) => set({ arguments: v })"
          />
        </CfgGroup>

        <!-- Failure alert -->
        <CfgGroup label-hidden>
          <CfgRow :description="t('resources.action.alert')">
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
          :description="t('resources.action.scheduleDescription')"
        >
          <CfgRow>
            <CfgSwitch
              :model-value="scheduleEnabled"
              :label="t('resources.common.enabled')"
              :disabled="disabled || !schedule"
              @update:model-value="(v: boolean) => set({ schedule_enabled: v })"
            />
          </CfgRow>
          <CfgRow :label="t('resources.common.schedule')">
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
          <CfgRow :description="t('resources.action.scheduleDescription')">
            <CfgSwitch
              :model-value="scheduleAlert"
              :label="t('resources.action.alert')"
              :disabled="disabled"
              @update:model-value="(v: boolean) => set({ schedule_alert: v })"
            />
          </CfgRow>
        </CfgGroup>

        <!-- Startup -->
        <CfgGroup label-hidden>
          <CfgRow
            :label="t('resources.action.runAtStartup')"
            :description="t('resources.action.runAtStartupDescription')"
          >
            <CfgSwitch
              :model-value="runAtStartup"
              :label="t('resources.action.runAtStartup')"
              :disabled="disabled"
              @update:model-value="(v: boolean) => set({ run_at_startup: v })"
            />
          </CfgRow>
        </CfgGroup>

        <!-- Reload deno deps -->
        <CfgGroup label-hidden>
          <CfgRow
            :label="t('resources.action.reloadDeps')"
            :description="t('resources.action.reloadDepsDescription')"
          >
            <CfgSwitch
              :model-value="reloadDenoDeps"
              :label="t('resources.action.reloadDeps')"
              :disabled="disabled"
              @update:model-value="(v: boolean) => set({ reload_deno_deps: v })"
            />
          </CfgRow>
        </CfgGroup>

        <!-- Webhooks -->
        <CfgGroup
          :label="t('resources.common.webhooks')"
          :description="webhookDescription"
        >
          <WebhookSection
            resource="action"
            :id="props.id"
            :name="(action as Types.Action | undefined)?.name"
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
import { Types } from "@/api/komodo-client";
import { useConfigCanWrite, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { CodeEditor } from "@/ui";
import TimezoneSelector from "@/components/common/TimezoneSelector.vue";
import WebhookSection from "@/components/common/WebhookSection.vue";
import CfgShell from "@/resources/build/CfgShell.vue";
import CfgGroup from "@/resources/build/CfgGroup.vue";
import CfgRow from "@/resources/build/CfgRow.vue";
import CfgInput from "@/resources/build/CfgInput.vue";
import CfgSelect from "@/resources/build/CfgSelect.vue";
import CfgSwitch from "@/resources/build/CfgSwitch.vue";
import ActionLastRun from "./ActionLastRun.vue";
import { useFullAction } from "./index";
import { useDraft } from "./use-draft";
import {
  defaultArguments,
  fileFormatLanguage,
  fmtFileFormat,
  scheduleIsCron,
  schedulePlaceholder,
} from "@/resources/procedure/procedure-lib";
import { useResourceT } from "./resource-kit";
/**
 * The Action Config tab.
 *
 *   - `Action File`: the TypeScript script, run by Deno with the
 *     pre-initialised `komodo` client (`file_contents`), and the Last Run
 *     output right below it.
 *   - `Arguments`: its default arguments, in one of the `FileFormat`s
 *     (key_value / toml / yaml / json).
 *   - `Alert`, `Schedule`, `Startup`, `Reload`, `Webhooks`: the same
 *     run/schedule/webhook fields the official config exposes.
 *
 * Every change lands in the per-user draft; `UpdateAction` sends only
 * what changed.
 */
const props = defineProps<{ id: string }>();
const t = useResourceT();

const action = useFullAction(props.id);
const config = computed(
  () => (action.value as Types.Action | undefined)?.config,
);
const canWrite = useConfigCanWrite({ type: "Action", id: props.id });
const disabled = computed(() => !canWrite.value);

const {
  value: update,
  set: setUpdate,
  reset: resetDraft,
  dirty,
} = useDraft<Partial<Types.ActionConfig>>({
  key: `action-${props.id}-update-v1`,
  defaultValue: {},
  readOnly: disabled,
});

const { mutateAsync, isPending: saving } = useWrite("UpdateAction", {
  onSuccess: () => {
    toast(t("resources.common.saved"), "success");
  },
});

function set(patch: Partial<Types.ActionConfig>) {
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

const branch = ref("main");
const idOrName = ref<"Id" | "Name">("Id");
const integration = ref<"Github" | "Gitlab">("Github");

const fileContents = computed(
  () => update.value.file_contents ?? config.value?.file_contents ?? "",
);
const argumentsFormat = computed<Types.FileFormat>(
  () =>
    update.value.arguments_format ??
    config.value?.arguments_format ??
    Types.FileFormat.KeyValue,
);
const argumentsText = computed(
  () =>
    update.value.arguments ??
    config.value?.arguments ??
    defaultArguments(argumentsFormat.value),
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
    Types.ScheduleFormat.English,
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
const runAtStartup = computed(
  () => update.value.run_at_startup ?? config.value?.run_at_startup ?? false,
);
const reloadDenoDeps = computed(
  () =>
    update.value.reload_deno_deps ?? config.value?.reload_deno_deps ?? false,
);
const webhookEnabled = computed(
  () => update.value.webhook_enabled ?? config.value?.webhook_enabled ?? false,
);
const webhookSecret = computed(
  () => update.value.webhook_secret ?? config.value?.webhook_secret ?? "",
);
const webhookDescription = computed(() =>
  t("resources.action.webhookDescription", {
    integration: integration.value,
  }),
);

const formatOptions = computed(() => [
  { value: "English", label: t("resources.common.schedule") + " (English)" },
  { value: "Cron", label: t("resources.common.schedule") + " (CRON)" },
]);
const fileFormatOptions = computed(() =>
  Object.values(Types.FileFormat).map((format) => ({
    value: format,
    label: fmtFileFormat(format),
  })),
);
</script>

<style scoped>
.action-config {
  min-width: 0;
}

.action-file-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  min-width: 0;
  font-size: var(--ak-fs-small);
}

.action-args-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.action-args-toolbar > :deep(*) {
  flex: 1 1 220px;
  min-width: 0;
}
</style>
