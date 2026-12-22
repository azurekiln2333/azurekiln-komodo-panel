/**
 * Custom test alert: composes a `SendAlert` (level + message + details),
 * optionally limited to specific Alerters.
 *
 * `SendAlert` takes `alerters?: string[]`; when omitted Core sends the
 * alert to every configured Alerter with the `Custom` alert type
 * whitelisted (or not blacklisted), which is why the Alerter picker is
 * optional and defaults to "All Custom Alerters".
 */
<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { useExecute, useInvalidate, useRead } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button, FormField, Modal, Pill } from "@/ui";
import { Types } from "@/api/komodo-client";

const props = withDefaults(defineProps<{ alerterId?: string; alerterName?: string }>(), {});
const { t } = useI18n();

const open = ref(false);
const level = ref<Types.SeverityLevel>(Types.SeverityLevel.Ok);
const message = ref("");
const details = ref("");
const selectedAlerters = ref<string[]>(props.alerterId ? [props.alerterId] : []);

const levels = computed<{ value: Types.SeverityLevel; label: string }[]>(() => [
  { value: Types.SeverityLevel.Ok, label: t("OK") },
  { value: Types.SeverityLevel.Warning, label: t("Warning") },
  { value: Types.SeverityLevel.Critical, label: t("Critical") },
]);

const alerters = useRead("ListAlerters", {}, { enabled: open });

const invalidate = useInvalidate();
const { mutateAsync, isPending } = useExecute("SendAlert", {
  onSuccess: () => {
    invalidate(["ListUpdates"]);
    toast(t("Test alert sent."), "success");
    open.value = false;
    message.value = "";
    details.value = "";
  },
});

const canSend = computed(() => message.value.trim().length > 0);

async function send() {
  if (!canSend.value) return;
  await mutateAsync({
    level: level.value,
    message: message.value.trim(),
    details: details.value.trim() || undefined,
    // Empty: every Custom-whitelisted Alerter (Core's rule).
    alerters: selectedAlerters.value.length ? selectedAlerters.value : undefined,
  } as any);
}

function toggleAlerter(id: string) {
  selectedAlerters.value = selectedAlerters.value.includes(id)
    ? selectedAlerters.value.filter((existing) => existing !== id)
    : [...selectedAlerters.value, id];
}
</script>

<template>
  <Button variant="default" @click="open = true">{{ t("Send Test Alert") }}</Button>

  <Modal v-model:open="open" :title="t('Send Test Alert')" size="md">
    <FormField :label="t('Level')">
      <select v-model="level" class="ak-select">
        <option v-for="option in levels" :key="option.value" :value="option.value">
          {{ option.label }}
        </option>
      </select>
    </FormField>

    <FormField :label="t('Message')" :hint="t('Required.')" id="send-alert-message">
      <input
        id="send-alert-message"
        v-model="message"
        class="ak-input"
        type="text"
        autocomplete="off"
        :placeholder="t('Input message')"
      />
    </FormField>

    <FormField :label="t('Details')" :hint="t('Optional.')">
      <textarea v-model="details" class="ak-textarea" rows="4" :placeholder="t('Input details')" />
    </FormField>

    <FormField :label="t('Alerters')" :hint="t('Empty sends to every Custom-whitelisted Alerter.')">
      <div class="send-alert__alerters ak-chips">
        <Pill
          v-for="alerter in alerters.data.value ?? []"
          :key="alerter.id"
          small
          :tone="selectedAlerters.includes(alerter.id) ? 'ok' : 'default'"
          @click="toggleAlerter(alerter.id)"
        >
          {{ alerter.name }}
        </Pill>
      </div>
      <p v-if="selectedAlerters.length === 0" class="ak-muted">
        {{ t("All Custom Alerters") }}
      </p>
    </FormField>

    <template #footer>
      <Button variant="default" @click="open = false">{{ t("Cancel") }}</Button>
      <Button :loading="isPending" :disabled="!canSend" @click="send">
        {{ t("Send Alert") }}
      </Button>
    </template>
  </Modal>
</template>


<style scoped>
.send-alert__alerters {
  align-items: center;
  gap: 6px;
  min-width: 0;
}
</style>