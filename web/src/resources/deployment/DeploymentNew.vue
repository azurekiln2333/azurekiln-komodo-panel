<script setup lang="ts">
/**
 * New Deployment dialog (`CreateDeployment`, or `CopyDeployment` when a
 * template / source is picked).
 *
 * Mirrors `NewResourceWithDeployTarget` in
 * `komodo-main/ui/src/resources/new-with-deploy-target.tsx`:
 *  - name is required
 *  - a Server or a Swarm (mutually exclusive) can be picked as deploy target
 *  - an optional Build id pre-wires a `Build` image
 *  - existing deployment templates are offered as copy sources
 */
import { computed, ref, watch } from "vue";
import { useI18n } from "@/i18n";
import { Types } from "@/api/komodo-client";
import { useRead, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { Button, FormField, Modal, SearchPicker } from "@/ui";

const props = withDefaults(
  defineProps<{
    modelValue?: boolean;
    open?: boolean;
    /** Preselected deploy target (deploy from a Server / Swarm page). */
    serverId?: string;
    swarmId?: string;
    /** Picking a Build wires the deployment's `image` to that Build. */
    buildId?: string;
    /** A source deployment to copy from. */
    copyId?: string;
  }>(),
  { modelValue: false, open: false },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: boolean): void;
  (e: "update:open", value: boolean): void;
  (e: "created", id: string): void;
}>();

const { t } = useI18n();

const open = computed({
  get: () => props.open || props.modelValue,
  set: (value: boolean) => {
    emit("update:open", value);
    emit("update:modelValue", value);
  },
});

const name = ref("");
const serverId = ref(props.serverId ?? "");
const swarmId = ref(props.swarmId ?? "");
const templateId = ref(props.copyId ?? "");

/** The lists backing the pickers (both are optional). */
const swarms = useRead("ListSwarms", () => ({}));
const servers = useRead("ListServers", () => ({}));
const templates = useRead(
  "ListDeployments",
  () => ({ query: { templates: Types.TemplatesQueryBehavior.Only } }),
);

const showSwarms = computed(() => (swarms.data.value?.length ?? 0) > 0);

const serverOptions = computed(() =>
  (servers.data.value ?? []).map((server) => ({
    value: server.id,
    label: server.name,
    sublabel: server.id,
  })),
);
const swarmOptions = computed(() =>
  (swarms.data.value ?? []).map((swarm) => ({
    value: swarm.id,
    label: swarm.name,
    sublabel: swarm.id,
  })),
);
const templateOptions = computed(() =>
  (templates.data.value ?? []).map((deployment) => ({
    value: deployment.id,
    label: deployment.name,
    sublabel: deployment.id,
  })),
);

const { mutateAsync: create, isPending: creating } = useWrite("CreateDeployment");
const { mutateAsync: copy, isPending: copying } = useWrite("CopyDeployment");

const loading = computed(() => creating.value || copying.value);
const canSubmit = computed(() => name.value.trim().length > 0 && !loading.value);

watch(
  () => props.serverId,
  (value) => {
    if (value) serverId.value = value;
  },
);
watch(
  () => props.swarmId,
  (value) => {
    if (value) swarmId.value = value;
  },
);
watch(
  () => props.copyId,
  (value) => {
    if (value) templateId.value = value;
  },
);

function reset() {
  name.value = "";
  serverId.value = props.serverId ?? "";
  swarmId.value = props.swarmId ?? "";
  templateId.value = props.copyId ?? "";
}

async function submit() {
  if (!canSubmit.value) return;
  const trimmed = name.value.trim();
  try {
    const result = templateId.value
      ? await copy({ name: trimmed, id: templateId.value })
      : await create({
          name: trimmed,
          config: {
            server_id: serverId.value,
            swarm_id: swarmId.value,
            ...(props.buildId
              ? { image: { type: "Build", params: { build_id: props.buildId } } }
              : {}),
          },
        });
    const id = (result as { _id?: { $oid?: string } })?._id?.$oid;
    toast(t("common.created"), "success");
    open.value = false;
    reset();
    if (id) emit("created", id);
  } catch {
    /* the hook already showed the error toast */
  }
}
</script>

<template>
  <Modal
    v-model:open="open"
    :title="t('resources.new')"
    :subtitle="t('resources.types.Deployment')"
    narrow
  >
    <form class="deploy-new" @submit.prevent="submit">
      <FormField :label="t('resources.sectionName')">
        <input
          v-model="name"
          class="ak-input"
          type="text"
          autofocus
          autocomplete="off"
          spellcheck="false"
          :placeholder="t('resources.searchPlaceholder')"
          :aria-label="t('resources.sectionName')"
        />
      </FormField>

      <template v-if="!templateId">
        <FormField :label="t('resources.types.Server')">
          <SearchPicker
            v-model="serverId"
            :options="serverOptions"
            :placeholder="t('common.selectPlaceholder')"
            :empty-label="t('common.none')"
            :disabled="!!swarmId"
            clearable
          />
        </FormField>

        <FormField
          v-if="showSwarms"
          :label="t('resources.types.Swarm')"
        >
          <SearchPicker
            v-model="swarmId"
            :options="swarmOptions"
            :placeholder="t('common.selectPlaceholder')"
            :empty-label="t('common.none')"
            :disabled="!!serverId"
            clearable
          />
        </FormField>
      </template>

      <FormField
        v-if="templateOptions.length || templateId"
        :label="t('resources.sectionTemplate')"
      >
        <SearchPicker
          v-model="templateId"
          :options="templateOptions"
          :placeholder="t('common.selectPlaceholder')"
          :empty-label="t('common.none')"
          clearable
        />
      </FormField>
    </form>

    <template #footer>
      <Button :disabled="loading" @click="open = false">
        {{ t("common.cancel") }}
      </Button>
      <Button variant="primary" :disabled="!canSubmit" :loading="loading" @click="submit">
        {{ t("common.create") }}
      </Button>
    </template>
  </Modal>
</template>

<style scoped>
.deploy-new {
  display: grid;
  gap: 14px;
  min-width: 0;
}
</style>
