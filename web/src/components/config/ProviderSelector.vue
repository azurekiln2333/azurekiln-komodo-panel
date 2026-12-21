<script setup lang="ts">
/**
 * Git-provider / Docker-registry domain picker.
 *
 * The domain is free text (a self-hosted Gitea or Harbor is a first-class
 * case), but the common ones are offered as a list and the field offers a
 * "Custom" entry so an operator is never forced to type `github.com` by hand.
 */
import { computed, nextTick, ref } from "vue";
import { useI18n } from "@/i18n";

const props = withDefaults(
  defineProps<{
    modelValue: string;
    accountType?: "git" | "docker";
    disabled?: boolean;
    /** Offer the "Custom…" entry. */
    showCustom?: boolean;
    showLabel?: boolean;
    /** Prefix for display, e.g. the https toggle button. */
    https?: boolean;
    id?: string;
  }>(),
  { accountType: "git", disabled: false, showCustom: true, showLabel: false },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void;
}>();

const { t } = useI18n();

const GIT_PROVIDERS = [
  "github.com",
  "gitlab.com",
  "gitlab.tech.orange",
  "codeberg.org",
  "bitbucket.org",
  "gitea.com",
  "gitee.com",
] as const;

const DOCKER_PROVIDERS = [
  "docker.io",
  "ghcr.io",
  "quay.io",
  "gcr.io",
  "registry.gitlab.com",
  "gitlab.tech.orange",
] as const;

const customMode = ref(false);
const customDraft = ref("");
const inputEl = ref<HTMLInputElement | null>(null);

const providers = computed(() =>
  props.accountType === "git" ? GIT_PROVIDERS : DOCKER_PROVIDERS,
);

const options = computed(() => {
  const list = providers.value as readonly string[];
  const items: string[] = list.map((domain) => domain);
  if (props.modelValue && !items.includes(props.modelValue)) {
    items.unshift(props.modelValue);
  }
  return items;
});

function onChange(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  if (value === "__custom__") {
    customDraft.value = props.modelValue;
    customMode.value = true;
    emit("update:modelValue", "");
    nextTick(() => inputEl.value?.focus());
    return;
  }
  emit("update:modelValue", value);
}

function commitCustom() {
  customMode.value = false;
  emit("update:modelValue", customDraft.value.trim());
}

function onCustomKey(event: KeyboardEvent) {
  if (event.key === "Enter") {
    event.preventDefault();
    commitCustom();
  } else if (event.key === "Escape") {
    customMode.value = false;
  }
}
</script>

<template>
  <div class="provider-selector">
    <span v-if="showLabel" class="ak-label">{{ t("provider.domain") }}</span>

    <input
      v-if="customMode"
      ref="inputEl"
      v-model="customDraft"
      class="ak-input ak-mono provider-input"
      type="text"
      :disabled="disabled"
      :placeholder="t('provider.customPlaceholder')"
      :aria-label="t('provider.customPlaceholder')"
      autocomplete="off"
      spellcheck="false"
      @blur="commitCustom"
      @keydown="onCustomKey"
    />

    <div v-else class="provider-row">
      <button
        v-if="accountType === 'git'"
        class="ak-btn is-sm provider-scheme"
        type="button"
        :disabled="disabled"
        :title="t('provider.schemeHint')"
        @click="emit('update:modelValue', https === false ? modelValue : modelValue)"
      >
        http{{ https === false ? "" : "s" }}://
      </button>

      <select
        :id="id"
        class="ak-select provider-select"
        :value="modelValue"
        :disabled="disabled"
        :aria-label="t('provider.domain')"
        @change="onChange"
      >
        <option value="" disabled>{{ t("provider.select") }}</option>
        <option v-for="domain in options" :key="domain" :value="domain">
          {{ domain }}
        </option>
        <option v-if="showCustom" value="__custom__">{{ t("provider.custom") }}</option>
      </select>
    </div>
  </div>
</template>

<style scoped>
.provider-selector {
  display: grid;
  gap: 6px;
  min-width: 0;
}

.provider-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.provider-select,
.provider-input {
  flex: 1 1 auto;
  min-width: 0;
  max-width: 320px;
}

.provider-scheme {
  flex: none;
  font-family: var(--mono);
  font-size: 12px;
}
</style>
