<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { useExecute, useInvalidate, useRead, useUser } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { CodeEditor, ConfirmModal, Modal, Button, CopyText } from "@/ui";

const { t } = useI18n();
const user = useUser().data;
const isAdmin = computed(() => !!user.value?.admin);
const coreInfo = useRead("GetCoreInfo", {}).data;
const infoOpen = ref(false);
const confirmKey = ref<string | null>(null);
const invalidate = useInvalidate();

function onResult(ok: boolean) {
  invalidate(["GetCoreInfo"]);
  toast(ok ? t("settings.maintenance.executed") : t("settings.maintenance.failed"), ok ? "success" : "error");
}

const clearRepoCache = useExecute("ClearRepoCache", { onSuccess: () => onResult(true), onError: () => onResult(false) });
const backupCoreDatabase = useExecute("BackupCoreDatabase", { onSuccess: () => onResult(true), onError: () => onResult(false) });
const globalAutoUpdate = useExecute("GlobalAutoUpdate", { onSuccess: () => onResult(true), onError: () => onResult(false) });
const rotateAllServerKeys = useExecute("RotateAllServerKeys", { onSuccess: () => onResult(true), onError: () => onResult(false) });
const rotateCoreKeys = useExecute("RotateCoreKeys", { onSuccess: () => onResult(true), onError: () => onResult(false) });
const rotateEncryptionKey = useExecute("RotateEncryptionKey", { onSuccess: () => onResult(true), onError: () => onResult(false) });

const itemList = computed(() => [
  { key: "ClearRepoCache", label: t("settings.maintenance.clearRepoCache"), desc: t("settings.maintenance.clearRepoCacheDesc"), pending: clearRepoCache.isPending.value, run: () => clearRepoCache.mutate({}) },
  { key: "BackupCoreDatabase", label: t("settings.maintenance.backupCoreDatabase"), desc: t("settings.maintenance.backupCoreDatabaseDesc"), pending: backupCoreDatabase.isPending.value, run: () => backupCoreDatabase.mutate({}) },
  { key: "GlobalAutoUpdate", label: t("settings.maintenance.globalAutoUpdate"), desc: t("settings.maintenance.globalAutoUpdateDesc"), pending: globalAutoUpdate.isPending.value, run: () => globalAutoUpdate.mutate({ skip_auto_update: false }) },
  { key: "RotateAllServerKeys", label: t("settings.maintenance.rotateAllServerKeys"), desc: t("settings.maintenance.rotateAllServerKeysDesc"), pending: rotateAllServerKeys.isPending.value, run: () => rotateAllServerKeys.mutate({}) },
  { key: "RotateCoreKeys", label: t("settings.maintenance.rotateCoreKeys"), desc: t("settings.maintenance.rotateCoreKeysDesc"), pending: rotateCoreKeys.isPending.value, run: () => rotateCoreKeys.mutate({ force: false }) },
  { key: "RotateEncryptionKey", label: t("settings.maintenance.rotateEncryptionKey"), desc: t("settings.maintenance.rotateEncryptionKeyDesc"), pending: rotateEncryptionKey.isPending.value, run: () => rotateEncryptionKey.mutate({}) },
]);

const activeItem = computed(
  () => itemList.value.find((item) => item.key === confirmKey.value) ?? null,
);

function runConfirmed() {
  activeItem.value?.run();
  confirmKey.value = null;
}
</script>

<template>
  <div class="core-info-banner ak-card">
    <div class="core-info-head">
      <div class="core-info-title-row">
        <span class="ak-mono core-info-title">{{ coreInfo?.title || "Komodo" }}</span>
        <span class="ak-badge is-primary">{{ t("settings.coreInfo") }}</span>
      </div>
      <div>
        <Button variant="ghost" size="sm" @click="infoOpen = true">
          {{ t("settings.viewCoreInfo") }}
        </Button>
      </div>
    </div>

    <div v-if="coreInfo?.public_key" class="core-info-key">
      <span class="ak-muted ak-small">{{ t("settings.publicKey") }}:</span>
      <CopyText :value="coreInfo.public_key" :label="t('settings.publicKey')" monospace />
    </div>

    <div v-if="isAdmin" class="core-maintenance">
      <div class="core-maintenance-title">{{ t("settings.maintenance.title") }}</div>
      <div class="core-maintenance-grid">
        <Button
          v-for="item in itemList"
          :key="item.key"
          variant="secondary"
          size="sm"
          :title="item.desc"
          :loading="item.pending"
          @click="confirmKey = item.key"
        >
          {{ item.label }}
        </Button>
      </div>
    </div>

    <ConfirmModal
      :open="activeItem !== null"
      :title="activeItem?.label ?? ''"
      :message="activeItem?.desc ?? ''"
      :confirm-label="activeItem?.label"
      :loading="activeItem?.pending ?? false"
      @update:open="(open: boolean) => { if (!open) confirmKey = null; }"
      @confirm="runConfirmed"
    />

    <Modal :open="infoOpen" :title="t('settings.coreInfo')" size="xl" @update:open="(v: boolean) => (infoOpen = v)">
      <CodeEditor
        :model-value="coreInfo ? JSON.stringify(coreInfo, undefined, 2) : ''"
        language="json"
        read-only
      />
    </Modal>
  </div>
</template>

<style scoped>
.core-info-banner { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px; padding: 16px; }
.core-info-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; min-width: 0; }
.core-info-title-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; min-width: 0; }
.core-info-title { font-size: 18px; font-weight: 700; overflow-wrap: anywhere; }
.core-info-key { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-width: 0; }
.core-maintenance { display: grid; gap: 8px; padding-top: 8px; border-top: 1px solid var(--border); }
.core-maintenance-title { font-size: 13px; font-weight: 650; color: var(--text-2); }
.core-maintenance-grid { display: flex; flex-wrap: wrap; gap: 8px; }
</style>
