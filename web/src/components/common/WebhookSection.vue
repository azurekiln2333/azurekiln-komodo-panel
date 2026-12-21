<script setup lang="ts">
/**
 * Run-webhook section for Actions and Procedures.
 *
 * The URL is built from the Core base, the resource kind and the id-or-name
 * flag, so the operator can copy exactly the URL their Git provider must POST
 * to. `__ANY__` branch means "no branch filter".
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import CopyButton from "@/ui/CopyButton.vue";
import FormField from "@/ui/FormField.vue";
import ConfigItem from "@/ui/ConfigItem.vue";
import Switch from "@/ui/Switch.vue";

const props = withDefaults(
  defineProps<{
    /** "action" or "procedure" — the URL path segment. */
    resource: "action" | "procedure";
    id: string;
    name?: string;
    /** "Id" or "Name" — how the target is addressed in the URL. */
    idOrName: "Id" | "Name";
    /** "Github" or "Gitlab" — picks the header the provider sends. */
    integration: "Github" | "Gitlab";
    branch: string;
    webhookEnabled: boolean;
    webhookSecret: string;
    disabled?: boolean;
  }>(),
  { disabled: false },
);

const emit = defineEmits<{
  (e: "update:branch", value: string): void;
  (e: "update:webhookEnabled", value: boolean): void;
  (e: "update:webhookSecret", value: string): void;
  (e: "update:idOrName", value: "Id" | "Name"): void;
  (e: "update:integration", value: "Github" | "Gitlab"): void;
}>();

const { t } = useI18n();

const base = typeof window !== "undefined" ? window.location.origin : "";
const target = computed(() => (props.idOrName === "Name" ? props.name ?? props.id : props.id));

const url = computed(() => {
  const branch = props.branch && props.branch !== "__ANY__" ? `/${props.branch}` : "";
  return `${base}/listener/${props.resource}${branch}?${props.idOrName.toLowerCase()}=${encodeURIComponent(target.value)}`;
});

const anyBranch = computed({
  get: () => props.branch === "__ANY__",
  set: (value: boolean) => emit("update:branch", value ? "__ANY__" : "main"),
});
</script>

<template>
  <div class="webhook-section">
    <ConfigItem :label="t('webhook.url')" :description="t('webhook.urlHint')">
      <div class="webhook-url">
        <code class="webhook-url-text">{{ url }}</code>
        <CopyButton :content="url" as-button size="sm" />
      </div>
    </ConfigItem>

    <ConfigItem :label="t('webhook.integration')" :description="t('webhook.integrationHint')">
      <select
        class="ak-select webhook-select"
        :value="integration"
        :disabled="disabled"
        @change="emit('update:integration', ($event.target as HTMLSelectElement).value as 'Github' | 'Gitlab')"
      >
        <option value="Github">GitHub</option>
        <option value="Gitlab">GitLab</option>
      </select>
    </ConfigItem>

    <ConfigItem :label="t('webhook.target')" :description="t('webhook.targetHint')">
      <select
        class="ak-select webhook-select"
        :value="idOrName"
        :disabled="disabled"
        @change="emit('update:idOrName', ($event.target as HTMLSelectElement).value as 'Id' | 'Name')"
      >
        <option value="Id">{{ t("webhook.byId") }}</option>
        <option value="Name">{{ t("webhook.byName") }}</option>
      </select>
    </ConfigItem>

    <ConfigItem :label="t('webhook.branch')" :description="t('webhook.branchHint')">
      <div class="webhook-branch">
        <input
          class="ak-input"
          type="text"
          :value="branch === '__ANY__' ? '' : branch"
          :disabled="disabled || anyBranch"
          :placeholder="t('webhook.branchPlaceholder')"
          :aria-label="t('webhook.branch')"
          @input="emit('update:branch', ($event.target as HTMLInputElement).value || 'main')"
        />
        <Switch v-model="anyBranch" :label="t('webhook.anyBranch')" :disabled="disabled" />
      </div>
    </ConfigItem>

    <ConfigItem :label="t('webhook.enabled')" :description="t('webhook.enabledHint')">
      <Switch
        :model-value="webhookEnabled"
        :label="t('webhook.enabled')"
        :disabled="disabled"
        @update:model-value="emit('update:webhookEnabled', $event)"
      />
    </ConfigItem>

    <FormField :label="t('webhook.secret')" :hint="t('webhook.secretHint')">
      <template #default="{ id: fieldId }">
        <input
          :id="fieldId"
          class="ak-input ak-mono"
          type="text"
          :value="webhookSecret"
          :disabled="disabled"
          autocomplete="off"
          spellcheck="false"
          :placeholder="t('webhook.secretPlaceholder')"
          @input="emit('update:webhookSecret', ($event.target as HTMLInputElement).value)"
        />
      </template>
    </FormField>
  </div>
</template>

<style scoped>
.webhook-section {
  display: grid;
  gap: 10px;
  min-width: 0;
}

.webhook-url {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.webhook-url-text {
  flex: 1 1 auto;
  min-width: 0;
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--panel);
  font-size: 12px;
  overflow-wrap: anywhere;
}

.webhook-select {
  max-width: 220px;
}

.webhook-branch {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.webhook-branch .ak-input {
  width: auto;
  flex: 1 1 160px;
  min-width: 120px;
}
</style>
