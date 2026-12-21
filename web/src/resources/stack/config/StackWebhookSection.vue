<script setup lang="ts">
/**
 * The Stack's webhooks: the URL a git provider calls to deploy on push, the
 * branch guard, the force-deploy toggle, the enabled switch and the custom
 * secret.
 *
 * Core serves these under `/listener/<integration>/stack/<id or name>/deploy`
 * on the webhook base URL from `GetCoreInfo`.
 */
import { computed, ref } from "vue";
import { Types } from "@/api/komodo-client";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import { Switch } from "@/ui";
import CopyText from "./CopyText.vue";

const props = withDefaults(
  defineProps<{
    stackId: string;
    name: string;
    branch?: string;
    enabled: boolean;
    forceDeploy: boolean;
    secret?: string;
    gitProvider?: string;
    disabled?: boolean;
  }>(),
  {
    branch: undefined,
    secret: undefined,
    gitProvider: undefined,
    disabled: false,
  },
);

const emit = defineEmits<{
  (e: "update", patch: Partial<Types.StackConfig>): void;
}>();

const { t } = useI18n();

const showSecret = ref(false);

/** The integration is Github unless the provider domain says GitLab. */
const integration = computed(() =>
  (props.gitProvider ?? "").includes("gitlab") ? "Gitlab" : "Github",
);

const coreInfo = useRead("GetCoreInfo", {}, { refetchInterval: false });
const baseUrl = computed(() => coreInfo.data.value?.webhook_base_url);
const webhookUrl = computed(() =>
  baseUrl.value
    ? `${baseUrl.value}/listener/${integration.value.toLowerCase()}/stack/${encodeURIComponent(props.stackId)}/deploy`
    : "",
);
</script>

<template>
  <div class="stack-webhook">
    <p class="ak-small ak-muted">
      {{
        t("stacks.config.webhookHint", {
          integration,
        })
      }}
    </p>

    <p v-if="!branch" class="ak-small ak-muted">{{ t("stacks.config.webhookBranchRequired") }}</p>

    <template v-else>
      <div class="stack-webhook__url">
        <span class="ak-label">{{ t("stacks.config.webhookUrl") }}</span>
        <CopyText v-if="webhookUrl" :content="webhookUrl" :label="t('stacks.config.webhookUrl')" />
        <span v-else class="ak-small ak-muted">{{ t("common.loading") }}</span>
      </div>

      <Switch
        :model-value="forceDeploy"
        :label="t('stacks.config.webhookForceDeploy')"
        :hint="t('stacks.config.webhookForceDeployHint')"
        :disabled="disabled"
        @update:model-value="emit('update', { webhook_force_deploy: $event })"
      />
    </template>

    <Switch
      :model-value="enabled"
      :label="t('stacks.config.webhookEnabled')"
      :hint="t('stacks.config.webhookEnabledHint')"
      :disabled="disabled"
      @update:model-value="emit('update', { webhook_enabled: $event })"
    />

    <label class="ak-field">
      <span class="ak-label">{{ t("stacks.config.webhookSecret") }}</span>
      <div class="stack-webhook__secret">
        <input
          class="ak-input ak-mono"
          :type="showSecret ? 'text' : 'password'"
          :value="secret ?? ''"
          :placeholder="t('stacks.config.webhookSecretPlaceholder')"
          :disabled="disabled"
          autocomplete="off"
          spellcheck="false"
          @input="emit('update', { webhook_secret: ($event.target as HTMLInputElement).value })"
        />
        <button
          type="button"
          class="ak-btn is-sm"
          :aria-pressed="showSecret"
          @click="showSecret = !showSecret"
        >
          {{ showSecret ? t("common.hide") : t("common.show") }}
        </button>
      </div>
      <span class="ak-hint">{{ t("stacks.config.webhookSecretHint") }}</span>
    </label>
  </div>
</template>

<style scoped>
.stack-webhook {
  display: grid;
  gap: 10px;
  max-width: 640px;
  min-width: 0;
}

.stack-webhook__url {
  display: grid;
  gap: 4px;
}

.stack-webhook .ak-label {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-2);
}

.stack-webhook .ak-hint {
  font-size: 12px;
  color: var(--muted);
}

.stack-webhook .ak-field {
  display: grid;
  gap: 6px;
}

.stack-webhook__secret {
  display: flex;
  align-items: center;
  gap: 6px;
}

.stack-webhook__secret .ak-input {
  flex: 1 1 240px;
  min-width: 0;
}
</style>
