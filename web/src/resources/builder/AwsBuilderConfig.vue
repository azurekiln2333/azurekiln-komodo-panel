<script setup lang="ts">
/**
 * AWS Builder config (`Types.AwsBuilderConfig`).
 *
 * Ported from `resources/builder/config/aws.tsx`: General (region,
 * instance_type, ami_id, volume_gb, key_pair_name), Network (subnet_id,
 * security_group_ids, assign_public_ip, use_public_ip), User Data
 * (user_data shell editor) and Connection (periphery_public_key, port,
 * use_https, insecure_tls).
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { usePermissions, useRead, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import {
  CodeEditor,
  ConfigItem,
  ConfigLayout,
  ConfigSection,
  InputList,
  Switch,
} from "@/ui";
import { useFullBuilder } from "./index";
import { Types } from "@/api/komodo-client";

const props = defineProps<{ id: string }>();
const { t } = useI18n();

const builder = useFullBuilder(props.id);
const permissions = usePermissions({ type: "Builder", id: props.id });
const canWrite = computed(() => permissions.value.canWrite);
const disabled = computed(() => !canWrite.value);

const params = computed(() => builder.value?.config?.params as Types.AwsBuilderConfig | undefined);
const update = ref<Partial<Types.AwsBuilderConfig>>({});
const saving = ref(false);

const { mutateAsync } = useWrite("UpdateBuilder");

function pick<K extends keyof Types.AwsBuilderConfig>(key: K): Types.AwsBuilderConfig[K] | undefined {
  if (key in update.value) return update.value[key] as Types.AwsBuilderConfig[K];
  return params.value?.[key];
}

function set(patch: Partial<Types.AwsBuilderConfig>) {
  if (disabled.value) return;
  update.value = { ...update.value, ...patch };
}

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
    await mutateAsync({ id: props.id, config: { type: "Aws", params: update.value } } as any);
    update.value = {};
    toast(t("Builder updated."), "success");
  } finally {
    saving.value = false;
  }
}

function reset() {
  update.value = {};
}

const securityGroupIds = computed(() => pick("security_group_ids") ?? []);

const coreInfo = useRead("GetCoreInfo", {});
const instanceTypes = computed<string[]>(
  () => (coreInfo.data.value as { aws_instance_types?: string[] } | undefined)?.aws_instance_types ?? [],
);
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
    <ConfigSection :title="t('General')">
      <ConfigItem
        :label="t('Region')"
        :description="t('Configure the AWS region to launch the instance in.')"
      >
        <input
          class="ak-input"
          type="text"
          :value="pick('region') ?? ''"
          :placeholder="t('Input region')"
          :disabled="disabled"
          @input="set({ region: ($event.target as HTMLInputElement).value })"
        />
      </ConfigItem>

      <ConfigItem
        :label="t('Instance Type')"
        :description="t('Choose the instance type to launch')"
      >
        <input
          class="ak-input"
          type="text"
          list="aws-builder-instance-types"
          :value="pick('instance_type') ?? ''"
          :placeholder="t('Input instance type')"
          :disabled="disabled"
          @input="set({ instance_type: ($event.target as HTMLInputElement).value })"
        />
        <datalist id="aws-builder-instance-types">
          <option v-for="item in instanceTypes" :key="item" :value="item" />
        </datalist>
      </ConfigItem>

      <ConfigItem
        :label="t('AMI ID')"
        :description="t('Create an AMI with Docker and Komodo Periphery installed.')"
      >
        <input
          class="ak-input"
          type="text"
          :value="pick('ami_id') ?? ''"
          :placeholder="t('Input AMI ID')"
          :disabled="disabled"
          @input="set({ ami_id: ($event.target as HTMLInputElement).value })"
        />
      </ConfigItem>

      <ConfigItem
        :label="t('Volume GB')"
        :description="t('The size of the disk to attach to the instance.')"
      >
        <input
          class="ak-input"
          type="number"
          min="0"
          :value="pick('volume_gb') ?? 0"
          :placeholder="t('Input size')"
          :disabled="disabled"
          @input="set({ volume_gb: Number(($event.target as HTMLInputElement).value) })"
        />
      </ConfigItem>

      <ConfigItem
        :label="t('Key Pair Name')"
        :description="t('Attach a key pair to the instance')"
      >
        <input
          class="ak-input"
          type="text"
          :value="pick('key_pair_name') ?? ''"
          :placeholder="t('Input key pair name')"
          :disabled="disabled"
          @input="set({ key_pair_name: ($event.target as HTMLInputElement).value })"
        />
      </ConfigItem>
    </ConfigSection>

    <ConfigSection :title="t('Network')">
      <ConfigItem
        :label="t('Subnet ID')"
        :description="t('Configure the subnet to launch the instance in.')"
      >
        <input
          class="ak-input"
          type="text"
          :value="pick('subnet_id') ?? ''"
          :placeholder="t('Input subnet ID')"
          :disabled="disabled"
          @input="set({ subnet_id: ($event.target as HTMLInputElement).value })"
        />
      </ConfigItem>

      <ConfigItem
        :label="t('Security Group IDs')"
        :description="t('Attach security groups to the instance.')"
      >
        <InputList
          :model-value="securityGroupIds"
          :add-label="t('Add Security Group')"
          :placeholder="t('Input ID')"
          :disabled="disabled"
          @update:model-value="(value: string[]) => set({ security_group_ids: value })"
        />
      </ConfigItem>

      <ConfigItem
        :label="t('Assign Public IP')"
        :description="t('Whether to assign a public IP to the build instance.')"
      >
        <Switch
          :model-value="pick('assign_public_ip') ?? false"
          :disabled="disabled"
          :label="t('Assign Public IP')"
          @update:model-value="(value: boolean) => set({ assign_public_ip: value })"
        />
      </ConfigItem>

      <ConfigItem
        :label="t('Use Public IP')"
        :description="t('Whether to connect to the instance over the public IP. Otherwise, will use the internal IP.')"
      >
        <Switch
          :model-value="pick('use_public_ip') ?? false"
          :disabled="disabled"
          :label="t('Use Public IP')"
          @update:model-value="(value: boolean) => set({ use_public_ip: value })"
        />
      </ConfigItem>
    </ConfigSection>

    <ConfigSection :title="t('User Data')" :description="t('Run a script to setup the instance.')">
      <CodeEditor
        :model-value="pick('user_data') ?? ''"
        language="shell"
        :read-only="disabled"
        :height="360"
        @update:model-value="(value: string) => set({ user_data: value })"
      />
    </ConfigSection>

    <ConfigSection :title="t('Connection')" label-hidden>
      <ConfigItem
        :label="t('Periphery Public Key')"
        :description="t('If provided, the associated private key must be set as Periphery \'private_key\'.')"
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

      <ConfigItem :label="t('Port')" :description="t('Configure the port to connect to Periphery on.')">
        <input
          class="ak-input"
          type="number"
          :value="pick('port') ?? 8120"
          :placeholder="t('Input port')"
          :disabled="disabled"
          @input="set({ port: Number(($event.target as HTMLInputElement).value) })"
        />
      </ConfigItem>

      <ConfigItem :label="t('Use HTTPS')" :description="t('Whether to connect to Periphery using HTTPS.')">
        <Switch
          :model-value="pick('use_https') ?? false"
          :disabled="disabled"
          :label="t('Use HTTPS')"
          @update:model-value="(value: boolean) => set({ use_https: value })"
        />
      </ConfigItem>

      <ConfigItem
        :label="t('Insecure TLS')"
        :description="t('Skip Periphery TLS certificate validation when HTTPS is enabled.')"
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

