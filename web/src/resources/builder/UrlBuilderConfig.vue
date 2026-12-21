<script setup lang="ts">
/**
 * Url Builder config (`Types.UrlBuilderConfig`): a Periphery address
 * (wss://...), its expected public key, and the TLS validation toggle.
 *
 * Ported from `resources/builder/config/url.tsx`. `insecure_tls` only
 * shows for a TLS address (one not starting `ws://`), as upstream.
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { usePermissions, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { ConfigItem, ConfigLayout, ConfigSection, Switch } from "@/ui";
import { useFullBuilder } from "./index";
import { Types } from "@/api/komodo-client";

const props = defineProps<{ id: string }>();
const { t } = useI18n();

const builder = useFullBuilder(props.id);
const permissions = usePermissions({ type: "Builder", id: props.id });
const canWrite = computed(() => permissions.value.canWrite);
const disabled = computed(() => !canWrite.value);

const params = computed(
  () => builder.value?.config?.params as Types.UrlBuilderConfig | undefined,
);
const update = ref<Partial<Types.UrlBuilderConfig>>({});
const saving = ref(false);

const { mutateAsync } = useWrite("UpdateBuilder");

function pick<K extends keyof Types.UrlBuilderConfig>(
  key: K,
): Types.UrlBuilderConfig[K] | undefined {
  if (key in update.value) return update.value[key] as Types.UrlBuilderConfig[K];
  return params.value?.[key];
}

function set(patch: Partial<Types.UrlBuilderConfig>) {
  if (disabled.value) return;
  update.value = { ...update.value, ...patch };
}

const address = computed(() => pick("address") ?? "");
/** A TLS address: `wss://...` (anything not starting `ws://`). */
const tlsAddress = computed(() => !!address.value && !address.value.startsWith("ws://"));

const changes = computed(() => {
  const result: Record<string, { field: string; original: unknown; updated: unknown }> = {};
  for (const [field, value] of Object.entries(update.value)) {
    const before = (params.value as Record<string, unknown> | undefined)?.[field];
    if (JSON.stringify(before) !== JSON.stringify(value)) {
      result[field] = { field, original: before, updated: value };
    }
  }
  return result;
});

const dirty = computed(() => Object.keys(changes.value).length > 0);

async function save() {
  if (!dirty.value) return;
  saving.value = true;
  try {
    await mutateAsync({ id: props.id, config: { type: "Url", params: update.value } } as any);
    update.value = {};
    toast(t("Builder updated."), "success");
  } finally {
    saving.value = false;
  }
}

function reset() {
  update.value = {};
}
</script>

<template>
  <ConfigLayout
    v-if="params"
    :dirty="dirty"
    :saving="saving"
    :can-save="!disabled"
    @save="save"
    @reset="reset"
  >
    <ConfigSection :title="t('General')" label-hidden>
      <ConfigItem :label="t('Address')" :description="t('The address of the Periphery agent')">
        <input
          class="ak-input"
          type="text"
          :value="address"
          placeholder="wss://periphery:8120"
          :disabled="disabled"
          @input="set({ address: ($event.target as HTMLInputElement).value })"
        />
      </ConfigItem>
    </ConfigSection>

    <ConfigSection :title="t('Connection')" label-hidden>
      <ConfigItem
        :label="t('Periphery Public Key')"
        :description="
          t(
            'If provided, the associated private key must be set as Periphery \'private_key\'. For Periphery -> Core connection, either this or using \'periphery_public_keys\' in Core config is required for Periphery to be able to connect.',
          )
        "
      >
        <input
          class="ak-input"
          type="text"
          :value="pick('periphery_public_key') ?? ''"
          placeholder="custom-public-key"
          :disabled="disabled"
          @input="set({ periphery_public_key: ($event.target as HTMLInputElement).value })"
        />
      </ConfigItem>

      <ConfigItem
        v-if="tlsAddress"
        :label="t('Insecure TLS')"
        :description="t('Skip Periphery TLS certificate validation.')"
      >
        <Switch
          :model-value="pick('insecure_tls') ?? false"
          :disabled="disabled"
          :label="t('Insecure TLS')"
          @update:model-value="(value: boolean) => set({ insecure_tls: value })"
        />
      </ConfigItem>
    </ConfigSection>
  </ConfigLayout>
</template>

