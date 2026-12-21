<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { useRead, useUser, useWrite, useInvalidate } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button, CodeEditor, ConfirmModal } from "@/ui";
import {
  fmtDateWithMinutes,
  fmtDuration,
  fmtUpperCamelcase,
  usableResourcePath,
} from "@/components/permissions/utils";
import AlertLevelBadge from "./AlertLevelBadge.vue";
import { useRouter } from "vue-router";

const props = defineProps<{ alertId: string }>();
const { t } = useI18n();
const router = useRouter();
const invalidate = useInvalidate();

const alert = useRead("GetAlert", { id: props.alertId }, { refetchInterval: 10_000 }).data;
const me = useUser().data;
const isAdmin = computed(() => !!me.value?.admin);

const closeAlert = useWrite("CloseAlert", {
  onSuccess: () => {
    invalidate(["ListAlerts"], ["GetAlert"]);
    void toast(t("alerts.closed"), "success");
  },
});

const duration = computed(() => {
  if (!alert.value) return "";
  return alert.value.resolved_ts
    ? fmtDuration(alert.value.ts, alert.value.resolved_ts)
    : t("alerts.ongoing");
});

const isSystem = computed(() => alert.value?.target.type === "System");
const canClose = computed(() => isAdmin.value && !!alert.value && !alert.value.resolved);

const closeOpen = ref(false);

function openTarget() {
  if (!alert.value || isSystem.value) return;
  router.push(`/${usableResourcePath(alert.value.target.type)}/${alert.value.target.id}`);
}
</script>

<template>
  <div class="alert-details">
    <div v-if="!alert" class="ak-muted">{{ t("common.loading") }}…</div>
    <template v-else>
      <div class="alert-details-head">
        <div>
          <h2>{{ fmtUpperCamelcase(alert.data.type) }}</h2>
          <div class="alert-details-meta">
            <button v-if="!isSystem" type="button" class="link-btn" @click="openTarget">
              {{ alert.target.type }} · {{ alert.target.id }}
            </button>
            <span v-else class="ak-muted">{{ t("alerts.system") }}</span>
            <span class="ak-muted ak-small">{{ fmtDateWithMinutes(new Date(alert.ts)) }}</span>
            <span class="ak-muted ak-small">{{ duration }}</span>
            <AlertLevelBadge :level="alert.level" />
            <span class="ak-badge" :class="alert.resolved ? 'is-success' : 'is-danger'">
              {{ alert.resolved ? t("alerts.resolved") : t("alerts.open") }}
            </span>
          </div>
        </div>
        <div class="alert-details-actions">
          <ConfirmModal
            v-if="canClose"
            v-model:open="closeOpen"
            :title="t('alerts.closeAlert')"
            :message="t('alerts.closeAlertConfirm')"
            :confirm-label="t('alerts.closeAlert')"
            danger
            :loading="closeAlert.isPending.value"
            @confirm="closeAlert.mutate({ id: props.alertId })"
          />
          <Button
            v-if="canClose"
            variant="danger"
            :loading="closeAlert.isPending.value"
            @click="closeOpen = true"
          >
            {{ t("alerts.closeAlert") }}
          </Button>
          <Button variant="ghost" @click="router.back()">{{ t("common.back") }}</Button>
        </div>
      </div>

      <CodeEditor
        :model-value="JSON.stringify(alert.data.data, undefined, 2)"
        language="json"
        read-only
      />
    </template>
  </div>
</template>

<style scoped>
.alert-details { display: grid; gap: 16px; }
.alert-details-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.alert-details-meta { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-top: 6px; }
.alert-details-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.link-btn { border: 0; background: transparent; color: var(--accent-text); font: inherit; padding: 0; cursor: pointer; }
.link-btn:hover { text-decoration: underline; }
</style>
