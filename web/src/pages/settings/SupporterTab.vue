<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { useInvalidate, useSetTitle, useJwt } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button, ConfirmModal, FormField, SectionCard } from "@/ui";
import { SUPPORTER_BASE_URL } from "@/lib/auth-state";

const { t } = useI18n();
useSetTitle("settings.tabs.supporter");

const jwt = useJwt();
const invalidate = useInvalidate();

// Dynamic import so the supporting library only loads when the Supporter tab is visited
async function supporterClient() {
  const mod = await import("mogh_supporter");
  return mod.MoghSupporterClient(SUPPORTER_BASE_URL, jwt.value);
}

const keyInfo = ref<{
  source?: string;
  config_key?: boolean;
  supporter?: { name?: string; tier?: string; since?: string; covers?: string };
  problem?: string;
} | null>(null);
const loadingInfo = ref(false);
const loadError = ref<string | null>(null);

const keyInput = ref("");
const saving = ref(false);

async function loadInfo() {
  loadingInfo.value = true;
  loadError.value = null;
  try {
    const client = await supporterClient();
    keyInfo.value = await client.read("GetSupporterKeyInfo", {});
  } catch (e) {
    loadError.value = e instanceof Error ? e.message : String(e);
  } finally {
    loadingInfo.value = false;
  }
}

async function setKey() {
  saving.value = true;
  try {
    const client = await supporterClient();
    await client.write("SetSupporterKey", { key: keyInput.value });
    toast(t("settings.supporter.saved"), "success");
    keyInput.value = "";
    await loadInfo();
  } catch (e) {
    toast(e instanceof Error ? e.message : String(e), "error");
  } finally {
    saving.value = false;
  }
}

async function deleteKey() {
  saving.value = true;
  try {
    const client = await supporterClient();
    await client.write("DeleteSupporterKey", {});
    toast(t("settings.supporter.deleted"), "success");
    await loadInfo();
  } catch (e) {
    toast(e instanceof Error ? e.message : String(e), "error");
  } finally {
    saving.value = false;
  }
}

void invalidate;
loadInfo();

const deleteOpen = ref(false);

const sourceLabel = computed(() => {
  switch (keyInfo.value?.source) {
    case "Stored":
      return t("settings.supporter.sourceStored");
    case "Config":
      return t("settings.supporter.sourceConfig");
    default:
      return t("settings.supporter.sourceNone");
  }
});
</script>

<template>
  <div class="settings-tab">
    <SectionCard :title="t('settings.supporter.title')">
      <p class="ak-muted">{{ t("settings.supporter.description") }}</p>

      <div v-if="loadError" class="ak-alert is-danger">{{ loadError }}</div>
      <div v-else-if="loadingInfo" class="ak-muted">{{ t("common.loading") }}…</div>
      <div v-else-if="keyInfo" class="supporter-status">
        <div class="supporter-row">
          <span class="ak-muted">{{ t("settings.supporter.source") }}:</span>
          <b>{{ sourceLabel }}</b>
        </div>
        <div v-if="keyInfo.supporter" class="supporter-row">
          <span class="ak-muted">{{ t("settings.supporter.name") }}:</span>
          <b>{{ keyInfo.supporter.name }}</b>
          <span class="ak-badge is-primary">{{ keyInfo.supporter.tier }}</span>
        </div>
        <div v-if="keyInfo.supporter?.covers" class="supporter-row">
          <span class="ak-muted">{{ t("settings.supporter.covers") }}:</span>
          <b>{{ keyInfo.supporter.covers }}</b>
        </div>
        <div v-if="keyInfo.problem" class="ak-alert is-danger">{{ keyInfo.problem }}</div>
      </div>

      <FormField :label="t('settings.supporter.key')" :hint="t('settings.supporter.keyHint')">
        <textarea v-model="keyInput" class="ak-input ak-mono" rows="3" :placeholder="t('settings.supporter.keyPlaceholder')" />
      </FormField>

      <div class="supporter-actions">
        <Button primary :disabled="!keyInput.trim() || saving" :loading="saving" @click="setKey">
          {{ t("settings.supporter.set") }}
        </Button>
        <Button variant="danger" v-if="keyInfo?.source === 'Stored'" :disabled="saving" @click="deleteOpen = true">
          {{ t("settings.supporter.delete") }}
        </Button>
      </div>
    </SectionCard>

    <ConfirmModal
      :open="deleteOpen"
      :title="t('settings.supporter.delete')"
      :message="t('settings.supporter.deleteConfirm')"
      :confirm-label="t('common.delete')"
      @update:open="(open: boolean) => (deleteOpen = open)"
      @confirm="deleteKey"
    />
  </div>
</template>

<style scoped>
.settings-tab { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; min-width: 0; }
.supporter-status { display: grid; gap: 6px; min-width: 0; }
.supporter-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-width: 0; }
.supporter-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
</style>
