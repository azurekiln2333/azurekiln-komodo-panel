<script setup lang="ts">
/**
 * Server Builder config (`Types.ServerBuilderConfig`): the server ids
 * builds are distributed across, as a one-picker-per-row list.
 *
 * Ported from `resources/builder/config/server.tsx` + ServerIdsField.
 * Each Server is picked once; a row can be removed and another added.
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { usePermissions, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button, ConfigItem, ConfigLayout, ConfigSection, IconButton } from "@/ui";
import ResourceSelector from "@/resources/shared/ResourceSelector.vue";
import { useFullBuilder } from "./index";
import { Types } from "@/api/komodo-client";

const props = defineProps<{ id: string }>();
const { t } = useI18n();

const builder = useFullBuilder(props.id);
const permissions = usePermissions({ type: "Builder", id: props.id });
const canWrite = computed(() => permissions.value.canWrite);
const disabled = computed(() => !canWrite.value);

const params = computed(
  () => builder.value?.config?.params as Types.ServerBuilderConfig | undefined,
);
const update = ref<Partial<Types.ServerBuilderConfig>>({});
const saving = ref(false);

const { mutateAsync } = useWrite("UpdateBuilder");

const serverIds = computed(() => (update.value.server_ids ?? params.value?.server_ids ?? []));

function setServerIds(next: string[]) {
  if (disabled.value) return;
  update.value = { ...update.value, server_ids: next };
}

function setAt(index: number, serverId: string) {
  setServerIds(serverIds.value.map((id, i) => (i === index ? serverId : id)));
}

function removeAt(index: number) {
  setServerIds(serverIds.value.filter((_, i) => i !== index));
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
    await mutateAsync({ id: props.id, config: { type: "Server", params: update.value } } as any);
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
    <ConfigSection :title="t('Server')" label-hidden>
      <ConfigItem
        :label="t('Select Servers')"
        :description="
          t('If multiple servers are configured, builds will be distributed among them.')
        "
      >
        <div class="server-ids ak-stack-sm">
          <div v-for="(serverId, index) in serverIds" :key="index" class="server-ids__row ak-row">
            <ResourceSelector
              type="Server"
              :exclude-ids="serverIds.filter((id) => id !== serverId)"
              :selected="serverId"
              :disabled="disabled"
              @update:selected="(next: string) => setAt(index, next)"
            />
            <IconButton
              v-if="!disabled"
              :label="t('Remove server')"
              danger
              size="sm"
              @click="removeAt(index)"
            >
              ×
            </IconButton>
          </div>
          <Button v-if="!disabled" variant="default" @click="setServerIds([...serverIds, ''])">
            {{ t("Add Server") }}
          </Button>
        </div>
      </ConfigItem>
    </ConfigSection>
  </ConfigLayout>
</template>


<style scoped>
.server-ids {
  min-width: 0;
}

.server-ids__row {
  flex-wrap: nowrap;
  gap: 8px;
  min-width: 0;
}

.server-ids__row > :deep(*:not(button)) {
  flex: 1 1 auto;
  min-width: 0;
}
</style>