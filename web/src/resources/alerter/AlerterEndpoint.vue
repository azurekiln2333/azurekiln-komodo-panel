<script setup lang="ts">
/**
 * Alerter endpoint editor: all five endpoint variants (Custom, Slack,
 * Discord, Ntfy, Pushover) with the url default of each, plus the Ntfy
 * email field.
 *
 * Ported from `resources/alerter/config/endpoint.tsx`. The url is a
 * masked password input: a Slack / Discord / Pushover url *is* the
 * credential (Core encrypts it), and `autocomplete="new-password"` stops
 * a browser from filling the user's own password into it.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { ConfigItem } from "@/ui";
import { Types } from "@/api/komodo-client";

const props = defineProps<{
  endpoint: Types.AlerterEndpoint | undefined;
  disabled?: boolean;
}>();
const emit = defineEmits<{ "update:endpoint": [Types.AlerterEndpoint] }>();

const { t } = useI18n();

const ENDPOINT_TYPES: Types.AlerterEndpoint["type"][] = [
  "Custom",
  "Discord",
  "Slack",
  "Ntfy",
  "Pushover",
];

function defaultUrl(type: Types.AlerterEndpoint["type"]): string {
  switch (type) {
    case "Custom":
      return "http://localhost:7000";
    case "Slack":
      return "https://hooks.slack.com/services/<team>/<channel>/<secret>";
    case "Discord":
      return "https://discord.com/api/webhooks/<id>/<token>";
    case "Ntfy":
      return "https://ntfy.sh/komodo";
    case "Pushover":
      return "https://api.pushover.net/1/messages.json?token=<token>&user=<user>";
    default:
      return "";
  }
}

const current = computed(() => props.endpoint);

function setType(type: Types.AlerterEndpoint["type"]) {
  emit("update:endpoint", {
    type,
    params: { url: defaultUrl(type) },
  } as Types.AlerterEndpoint);
}

/** The template cannot name `Types`, so the `<select>` value is narrowed here. */
function setTypeFromEvent(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  if ((ENDPOINT_TYPES as string[]).includes(value)) {
    setType(value as Types.AlerterEndpoint["type"]);
  }
}

function setUrl(url: string) {
  if (!current.value) return;
  emit("update:endpoint", {
    ...current.value,
    params: { ...current.value.params, url },
  } as Types.AlerterEndpoint);
}

/** Only the Ntfy endpoint carries an email. */
const ntfyEmail = computed(() =>
  current.value?.type === "Ntfy"
    ? ((current.value.params as Types.NtfyAlerterEndpoint).email ?? "")
    : "",
);

function setEmail(email: string) {
  if (current.value?.type !== "Ntfy") return;
  emit("update:endpoint", {
    ...current.value,
    params: { ...current.value.params, email },
  } as Types.AlerterEndpoint);
}
</script>

<template>
  <ConfigItem
    :label="t('Endpoint')"
    :description="t('Configure the endpoint to send the alert to.')"
  >
    <select
      class="ak-select"
      :value="current?.type ?? 'Custom'"
      :disabled="disabled"
      :aria-label="t('Endpoint Type')"
      @change="setTypeFromEvent"
    >
      <option v-for="type in ENDPOINT_TYPES" :key="type" :value="type">{{ type }}</option>
    </select>

    <input
      class="ak-input"
      type="password"
      :value="current?.params?.url ?? ''"
      :disabled="disabled"
      :aria-label="t('Endpoint url')"
      autocomplete="new-password"
      :placeholder="defaultUrl(current?.type ?? 'Custom')"
      @input="setUrl(($event.target as HTMLInputElement).value)"
    />
  </ConfigItem>

  <ConfigItem
    v-if="current?.type === 'Ntfy'"
    :label="t('Email')"
    :description="
      t(
        'Request Ntfy to send an email to this address. SMTP must be configured on the Ntfy instance. Only one email address per alerter is supported.',
      )
    "
  >
    <input
      class="ak-input"
      type="email"
      :value="ntfyEmail"
      :disabled="disabled"
      placeholder="john@example.com"
      @input="setEmail(($event.target as HTMLInputElement).value)"
    />
  </ConfigItem>
</template>

