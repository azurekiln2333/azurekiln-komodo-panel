<script setup lang="ts">
/**
 * The "Pushes to:" summary shown in a Builder's Image Registry section.
 *
 * A registry target is a triple: domain (where), account (who), organization
 * (which namespace). The label is rebuilt from those parts so the operator can
 * read the resolved image name at a glance; an empty domain means "Local" (the
 * image is never pushed). Organizations are only known to Core after it has
 * credentials for the registry, so they arrive via `ListImageRegistriesFromConfig`
 * and an unreachable registry degrades to free text rather than dead-end.
 */
import { computed } from "vue";
import { useI18n } from "@/i18n";
import { useRead } from "@/lib/hooks";
import ConfigItem from "@/ui/ConfigItem.vue";
import AccountSelector from "./AccountSelector.vue";
import OrganizationSelector from "./OrganizationSelector.vue";
import ProviderSelector from "./ProviderSelector.vue";

export interface ImageRegistryConfigValue {
  domain?: string;
  account?: string;
  organization?: string;
}

const props = withDefaults(
  defineProps<{
    registry?: ImageRegistryConfigValue;
    /** The Builder id the registry read is scoped to. */
    builderId?: string;
    /** Resolved image name shown at the end of the summary. */
    imageName?: string;
    disabled?: boolean;
  }>(),
  { disabled: false },
);

const emit = defineEmits<{
  (e: "update:registry", value: ImageRegistryConfigValue): void;
  (e: "remove"): void;
}>();

const { t } = useI18n();

function unwrap<T>(value: unknown): T | undefined {
  return (value && typeof value === "object" && "value" in value
    ? (value as { value: T }).value
    : value) as T | undefined;
}

const params = computed(() =>
  props.builderId ? { target: { type: "Builder", id: props.builderId } } : undefined,
);

const providersQuery = useRead(
  "ListImageRegistriesFromConfig" as never,
  params.value as never,
  { enabled: true },
) as unknown as { data?: unknown };

interface RegistryProvider {
  domain?: string;
  organizations?: string[];
}

const configProvider = computed<RegistryProvider | undefined>(() => {
  const rows = unwrap<RegistryProvider[]>(providersQuery.data) ?? [];
  if (!Array.isArray(rows)) return undefined;
  return rows.find((provider) => provider.domain === props.registry?.domain);
});

const organizations = computed<string[]>(() =>
  Array.isArray(configProvider.value?.organizations)
    ? (configProvider.value?.organizations ?? [])
    : [],
);

const namespace = computed(
  () => props.registry?.organization || props.registry?.account || "",
);

const domain = computed(() => props.registry?.domain ?? "");

const summary = computed(() => {
  if (!domain.value) return { local: true, parts: [] as string[] };
  const parts = [domain.value];
  parts.push(namespace.value || "<namespace>");
  if (props.imageName) parts.push(props.imageName);
  return { local: false, parts };
});

function update(patch: Partial<ImageRegistryConfigValue>) {
  emit("update:registry", { ...(props.registry ?? {}), ...patch });
}
</script>

<template>
  <ConfigItem :description="t('imageRegistry.description')">
    <template #label>
      <span class="registry-summary-label">
        <span class="ak-muted">{{ t("imageRegistry.pushesTo") }}</span>
        <span class="registry-target">
          <template v-if="!domain">
            <span class="ak-badge">{{ t("imageRegistry.local") }}</span>
          </template>
          <template v-else>
            {{ summary.parts[0] }} / {{ summary.parts[1] }}{{ summary.parts[2] ? " / " + summary.parts[2] : "" }}
          </template>
        </span>
      </span>
    </template>

    <div class="registry-row">
      <ProviderSelector
        :model-value="domain"
        account-type="docker"
        :show-custom="false"
        show-label
        :disabled="disabled"
        @update:model-value="update({ domain: $event })"
      />

      <AccountSelector
        :id="builderId"
        type="Builder"
        account-type="docker"
        :provider="domain"
        :selected="registry?.account"
        show-label
        :disabled="disabled || !domain"
        @update:model-value="update({ account: $event })"
      />

      <OrganizationSelector
        :organizations="organizations"
        :selected="registry?.organization"
        show-label
        :disabled="disabled"
        @update:model-value="update({ organization: $event })"
      />

      <button
        v-if="!disabled"
        class="ak-icon-btn is-danger registry-remove"
        type="button"
        :aria-label="t('imageRegistry.remove')"
        :title="t('imageRegistry.remove')"
        @click="emit('remove')"
      >
        <svg
          class="ak-icon ak-icon-sm"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          aria-hidden="true"
        >
          <path d="M5 12h14" />
        </svg>
      </button>
    </div>
  </ConfigItem>
</template>

<style scoped>
.registry-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 10px;
  min-width: 0;
}

.registry-remove {
  margin-bottom: 4px;
}

.registry-summary-label {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.registry-target {
  font-family: var(--mono);
  font-size: 12px;
  overflow-wrap: anywhere;
}
</style>
