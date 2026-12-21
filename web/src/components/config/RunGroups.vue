<script setup lang="ts">
/**
 * The two config groups an Action and a Procedure share: Schedule and
 * Webhooks.
 *
 * Both resources run on a schedule and/or on a Git push, and both configs had
 * their own copy of these fields. One component means the cron syntax hint, the
 * "enable is meaningless without an expression" rule and the webhook URL shape
 * stay identical for the two kinds.
 *
 * The webhook URL is built from the id-or-name flag (Core's listener accepts
 * either) and a branch, where `__ANY__` means "no branch filter".
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import ConfigItem from "@/ui/ConfigItem.vue";
import Switch from "@/ui/Switch.vue";
import TimezoneSelector from "@/components/common/TimezoneSelector.vue";

export type ScheduleFormat = "English" | "Cron";

export interface ScheduleConfig {
  schedule_enabled?: boolean;
  schedule_format?: ScheduleFormat;
  schedule?: string;
  schedule_timezone?: string;
  schedule_alert?: boolean;
}

export interface WebhookConfig {
  webhook_enabled?: boolean;
  webhook_secret?: string;
}

const props = withDefaults(
  defineProps<{
    kind: "Action" | "Procedure";
    /** The saved config (draft values are merged over it by the parent). */
    config: ScheduleConfig & WebhookConfig;
    /** The parent's pending update, which wins over `config`. */
    update?: Partial<ScheduleConfig & WebhookConfig>;
    /** Branch currently in the draft; `__ANY__` disables the filter. */
    branch?: string;
    disabled?: boolean;
    /** Base URL for the webhook (defaults to `window.location.origin`). */
    baseUrl?: string;
  }>(),
  { update: () => ({}), branch: "main", disabled: false },
);

const emit = defineEmits<{
  (e: "update", value: Partial<ScheduleConfig & WebhookConfig>): void;
  (e: "update:branch", value: string): void;
}>();

const { t } = useI18n();

const SCHEDULE_FORMATS: ScheduleFormat[] = ["English", "Cron"];

function value<K extends keyof (ScheduleConfig & WebhookConfig)>(
  key: K,
): (ScheduleConfig & WebhookConfig)[K] {
  const merged = { ...props.config, ...props.update };
  return merged[key];
}

const schedule = computed(() => value("schedule") ?? "");
const format = computed<ScheduleFormat>(() => value("schedule_format") ?? "English");
const isCron = computed(() => format.value === "Cron");

const scheduleEnabled = computed({
  get: () => (schedule.value ? !!value("schedule_enabled") : false),
  set: (next: boolean) => emit("update", { schedule_enabled: next }),
});

const scheduleAlert = computed({
  get: () => !!value("schedule_alert"),
  set: (next: boolean) => emit("update", { schedule_alert: next }),
});

const webhookEnabled = computed({
  get: () => !!value("webhook_enabled"),
  set: (next: boolean) => emit("update", { webhook_enabled: next }),
});

const anyBranch = computed({
  get: () => props.branch === "__ANY__",
  set: (next: boolean) => emit("update:branch", next ? "__ANY__" : "main"),
});

const origin = computed(
  () =>
    props.baseUrl ??
    (typeof window !== "undefined" ? window.location.origin : ""),
);

const scheduleHint = computed(() =>
  isCron.value ? t("runGroups.cronHint") : t("runGroups.englishHint"),
);

const schedulePlaceholder = computed(() =>
  isCron.value
    ? t("runGroups.cronPlaceholder")
    : t("runGroups.englishPlaceholder"),
);
</script>

<template>
  <div class="run-groups">
    <section class="run-group">
      <header class="run-group-head">
        <h3>{{ t("runGroups.schedule") }}</h3>
        <p class="ak-small ak-muted">
          {{ t("runGroups.scheduleDescription", { kind: kind.toLowerCase() }) }}
        </p>
      </header>

      <ConfigItem
        :label="t('runGroups.scheduleEnabled')"
        :description="t('runGroups.scheduleEnabledHint')"
      >
        <Switch
          v-model="scheduleEnabled"
          :label="t('runGroups.scheduleEnabled')"
          :disabled="disabled || !schedule"
        />
      </ConfigItem>

      <ConfigItem
        :label="t('runGroups.format')"
        :description="t('runGroups.formatHint')"
      >
        <select
          class="ak-select run-select"
          :value="format"
          :disabled="disabled"
          :aria-label="t('runGroups.format')"
          @change="emit('update', { schedule_format: ($event.target as HTMLSelectElement).value as ScheduleFormat })"
        >
          <option v-for="option in SCHEDULE_FORMATS" :key="option" :value="option">
            {{ option === "Cron" ? "CRON" : t("runGroups.english") }}
          </option>
        </select>
      </ConfigItem>

      <ConfigItem :label="t('runGroups.expression')" :description="scheduleHint">
        <input
          class="ak-input ak-mono run-expression"
          type="text"
          :value="schedule"
          :disabled="disabled"
          :placeholder="schedulePlaceholder"
          :aria-label="t('runGroups.expression')"
          autocomplete="off"
          spellcheck="false"
          @input="emit('update', { schedule: ($event.target as HTMLInputElement).value })"
        />
      </ConfigItem>

      <ConfigItem
        :label="t('runGroups.timezone')"
        :description="t('runGroups.timezoneHint')"
      >
        <TimezoneSelector
          :timezone="value('schedule_timezone') ?? ''"
          :disabled="disabled"
          @update:timezone="emit('update', { schedule_timezone: $event })"
        />
      </ConfigItem>

      <ConfigItem
        :label="t('runGroups.scheduleAlert')"
        :description="t('runGroups.scheduleAlertHint')"
      >
        <Switch
          v-model="scheduleAlert"
          :label="t('runGroups.scheduleAlert')"
          :disabled="disabled"
        />
      </ConfigItem>
    </section>

    <section class="run-group">
      <header class="run-group-head">
        <h3>{{ t("webhook.title") }}</h3>
        <p class="ak-small ak-muted">{{ t("runGroups.webhookDescription") }}</p>
      </header>

      <ConfigItem :label="t('webhook.url')" :description="t('webhook.urlHint')">
        <code class="run-webhook-url">{{
          `${origin}/listener/${kind.toLowerCase()}${
            branch && branch !== '__ANY__' ? `/${branch}` : ''
          }`
        }}</code>
      </ConfigItem>

      <ConfigItem
        :label="t('webhook.branch')"
        :description="t('webhook.branchHint')"
      >
        <div class="run-webhook-branch">
          <input
            class="ak-input"
            type="text"
            :value="branch === '__ANY__' ? '' : branch"
            :disabled="disabled || anyBranch"
            :placeholder="t('webhook.branchPlaceholder')"
            :aria-label="t('webhook.branch')"
            @input="emit('update:branch', ($event.target as HTMLInputElement).value || 'main')"
          />
          <Switch
            v-model="anyBranch"
            :label="t('webhook.anyBranch')"
            :disabled="disabled"
          />
        </div>
      </ConfigItem>

      <ConfigItem
        :label="t('webhook.enabled')"
        :description="t('webhook.enabledHint')"
      >
        <Switch
          v-model="webhookEnabled"
          :label="t('webhook.enabled')"
          :disabled="disabled"
        />
      </ConfigItem>

      <ConfigItem :label="t('webhook.secret')" :description="t('webhook.secretHint')">
        <input
          class="ak-input ak-mono run-select"
          type="text"
          :value="value('webhook_secret') ?? ''"
          :disabled="disabled"
          :placeholder="t('webhook.secretPlaceholder')"
          :aria-label="t('webhook.secret')"
          autocomplete="off"
          spellcheck="false"
          @input="emit('update', { webhook_secret: ($event.target as HTMLInputElement).value })"
        />
      </ConfigItem>
    </section>
  </div>
</template>

<style scoped>
.run-groups {
  display: grid;
  gap: 18px;
  min-width: 0;
}

.run-group {
  display: grid;
  gap: 10px;
  min-width: 0;
}

.run-group-head {
  display: grid;
  gap: 2px;
}

.run-group-head h3 {
  margin: 0;
  font-size: 14px;
}

.run-group-head p {
  margin: 0;
}

.run-select {
  max-width: 320px;
}

.run-expression {
  max-width: 400px;
}

.run-webhook-url {
  display: inline-block;
  max-width: 100%;
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--panel);
  font-size: 12px;
  overflow-wrap: anywhere;
}

.run-webhook-branch {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.run-webhook-branch .ak-input {
  flex: 1 1 160px;
  min-width: 120px;
  max-width: 260px;
}
</style>
