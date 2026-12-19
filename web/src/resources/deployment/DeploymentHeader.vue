<script setup lang="ts">
/**
 * The Deployment resource page header: name (inline rename), state badge,
 * deploy target (Server / Swarm), image / linked Build + version,
 * update-available badge and the actions cluster.
 *
 * Mirrors the `ResourcePageHeader` + `Info` entries of
 * `komodo-main/ui/src/resources/deployment/index.tsx`.
 */
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import {
  Image as ImageIcon,
  Server as ServerIcon,
  Sparkles,
  Trash2,
} from "lucide-vue-next";
import { useI18n } from "@/i18n";
import { useInvalidate, usePermissions, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button, ConfirmModal, EntityHeader, Pill } from "@/ui";
import ResourceLink from "@/resources/shared/ResourceLink.vue";
import { useFullDeployment } from "@/resources/deployment/use-deployment";
import { useDeployment } from "@/resources/deployment/use-deployment";
import DeploymentState from "@/resources/deployment/DeploymentState.vue";
import DeploymentUpdateAvailable from "@/resources/deployment/DeploymentUpdateAvailable.vue";
import { deploymentStateIntention } from "@/resources/deployment/deployment-color";
import { fmtDeploymentImage } from "@/resources/deployment/docker-image";

const props = defineProps<{ id: string }>();

const { t } = useI18n();
const router = useRouter();
const invalidate = useInvalidate();

const deployment = useDeployment(props.id);
const full = useFullDeployment(props.id);
const permissions = usePermissions({ type: "Deployment", id: props.id });
const canWriteNow = computed(() => permissions.value.canWrite);

const info = computed(() => deployment.value?.info);
const config = computed(() => full.value?.config);

const intent = computed(() =>
  deploymentStateIntention(info.value?.state, info.value?.update_available),
);

/** A small colored dot for the intention, so the header reads at a glance. */
const dotColor = computed(() => {
  switch (intent.value) {
    case "Good":
      return "var(--ok)";
    case "Warning":
      return "var(--warn)";
    case "Critical":
      return "var(--danger)";
    default:
      return "var(--muted)";
  }
});

const image = computed(() => info.value?.image);
const configuredImage = computed(() =>
  config.value?.image?.type === "Image" ? config.value.image.params.image : undefined,
);
const imageLabel = computed(
  () => fmtDeploymentImage(image.value, configuredImage.value, false) || t("common.na"),
);

/* ------------------------------ Rename ------------------------------ */

const renaming = ref(false);
const { mutateAsync: rename, isPending: renamePending } = useWrite("RenameDeployment", {
  onSuccess: () => {
    toast(t("common.saved"), "success");
    invalidate(["ListDeployments"], ["GetDeployment"]);
  },
});

async function onRename(name: string) {
  if (!canWriteNow.value) return;
  renaming.value = true;
  try {
    await rename({ id: props.id, name });
  } finally {
    renaming.value = false;
  }
}

/* ------------------------------ Delete ------------------------------ */

const deleteOpen = ref(false);
const { mutateAsync: deleteDeployment, isPending: deleting } = useWrite("DeleteDeployment", {
  onSuccess: () => {
    toast(t("common.deleted"), "success");
    invalidate(["ListDeployments"]);
    void router.push("/deployments");
  },
});

const canDelete = computed(() => permissions.value.canWrite);
</script>

<template>
  <div class="deploy-header">
    <EntityHeader
      :title="deployment?.name ?? id"
      :renamable="canWriteNow"
      :renamable-disabled="renamePending || renaming"
      :level="1"
      @rename="onRename"
    >
      <template #icon>
        <span class="deploy-header__icon" :style="{ color: dotColor }">
          <ServerIcon v-if="info?.swarm_id" :size="22" />
          <ImageIcon v-else :size="22" />
        </span>
      </template>

      <template #badges>
        <DeploymentState :id="id" />
        <Pill v-if="info?.update_available" tone="warn">
          <Sparkles :size="12" />
          {{ t("deployment.updateAvailable") }}
        </Pill>
        <Pill v-if="info?.build_id" tone="accent">
          {{ t("resources.build.one") }}
        </Pill>
        <Pill v-if="info?.swarm_id">
          {{ t("swarm.title") }}
        </Pill>
      </template>

      <template #subtitle>
        <span v-if="imageLabel" class="deploy-header__image">
          <ImageIcon :size="13" />
          {{ imageLabel }}
        </span>
        <span v-if="info?.status" class="deploy-header__status">{{ info.status }}</span>
      </template>

      <template #actions>
        <DeploymentUpdateAvailable :id="id" />
        <Button v-if="canDelete" variant="danger" size="sm" :disabled="deleting" @click="deleteOpen = true">
          <Trash2 :size="14" />
          {{ t("common.delete") }}
        </Button>
      </template>
    </EntityHeader>

    <div class="deploy-header__meta">
      <div class="deploy-header__meta-row">
        <span class="deploy-header__label">{{ t("deployment.config.target") }}</span>
        <ResourceLink v-if="info?.swarm_id" type="Swarm" :id="info.swarm_id" />
        <ResourceLink v-else-if="info?.server_id" type="Server" :id="info.server_id" />
        <span v-else class="muted">{{ t("common.unknown") }}</span>
      </div>

      <div class="deploy-header__meta-row">
        <span class="deploy-header__label">{{ t("deployment.config.image") }}</span>
        <ResourceLink v-if="info?.build_id" type="Build" :id="info.build_id" />
        <span v-else class="deploy-header__value">
          <ImageIcon :size="14" />
          {{ imageLabel }}
        </span>
      </div>

      <div v-if="info?.custom_name" class="deploy-header__meta-row">
        <span class="deploy-header__label">{{ t("deployment.config.customContainerName") }}</span>
        <span class="deploy-header__value">{{ info.custom_name }}</span>
      </div>
    </div>

    <ConfirmModal
      v-model:open="deleteOpen"
      :title="t('common.delete')"
      :confirm-label="t('common.delete')"
      :confirm-name="deployment?.name ?? id"
      danger
      :loading="deleting"
      @confirm="deleteDeployment({ id })"
    >
      <p>{{ t("resources.common.confirmByName", { name: deployment?.name ?? id }) }}</p>
    </ConfirmModal>
  </div>
</template>

<style scoped>
.deploy-header {
  display: grid;
  gap: 12px;
  min-width: 0;
}

.deploy-header__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.deploy-header__image,
.deploy-header__status {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 0.84rem;
  color: var(--muted);
}

.deploy-header__meta {
  display: grid;
  gap: 6px;
  padding: 10px 12px;
  background: var(--panel-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-8, 8px);
}

.deploy-header__meta-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
  font-size: 0.86rem;
}

.deploy-header__label {
  flex: 0 0 auto;
  min-width: 96px;
  color: var(--muted);
}

.deploy-header__value {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--text);
  word-break: break-all;
}

.muted {
  color: var(--muted);
}
</style>
