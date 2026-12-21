<script setup lang="ts">
/**
 * Update one or many Swarm nodes: role, availability, and labels to add or
 * remove. Current labels are preloaded for a single node via `InspectSwarmNode`.
 *
 * Mirrors `komodo-main/ui/src/resources/swarm/docker/nodes/update.tsx`.
 */
import { computed, ref, watch } from "vue";
import { Pencil } from "@/ui/ak-icons";
import { Types } from "@/api/komodo-client";
import { useExecute, usePermissions, useRead } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { Button, FormField, InputList, Modal } from "@/ui";
import { swarmNodeLabelPairs } from "@/components/swarm/swarm-nodes";

const props = withDefaults(
  defineProps<{
    swarm: string;
    /** The node ids. */
    nodes: string[];
    /** How the nodes are named for people (hostnames). */
    labels: string[];
    disabled?: boolean;
  }>(),
  { disabled: false },
);

const emit = defineEmits<{ updated: [] }>();

const { t } = useI18n();
const open = ref(false);
const perms = usePermissions({ type: "Swarm", id: props.swarm });
const canExecute = computed(() => perms.value.canExecute);

const inspect = useRead(
  "InspectSwarmNode",
  () => ({ swarm: props.swarm, node: props.nodes[0] ?? "" }),
  { enabled: computed(() => open.value && props.nodes.length === 1) },
);

const currentLabels = computed(() => swarmNodeLabelPairs(inspect.data.value?.Spec?.Labels));
const currentRole = computed(() => inspect.data.value?.Spec?.Role ?? "");
const currentAvailability = computed(() => inspect.data.value?.Spec?.Availability ?? "");

const role = ref<string | null>(null);
const availability = ref<string | null>(null);
const labelsToAdd = ref<string[]>([]);
const labelsToRemove = ref<string[]>([]);

const { mutate: updateNode, isPending } = useExecute("UpdateSwarmNode", {
  onSuccess: () => {
    open.value = false;
    resetForm();
    emit("updated");
  },
});

function resetForm() {
  role.value = null;
  availability.value = null;
  labelsToAdd.value = [];
  labelsToRemove.value = [];
}

watch(open, (isOpen) => {
  if (!isOpen) resetForm();
});

function onSubmit() {
  for (const node of props.nodes) {
    updateNode({
      swarm: props.swarm,
      node,
      role: role.value ? (role.value as Types.NodeSpecRoleEnum) : undefined,
      availability: availability.value
        ? (availability.value as Types.NodeSpecAvailabilityEnum)
        : undefined,
      label_add: labelsToAdd.value.length ? labelsToAdd.value : undefined,
      label_rm: labelsToRemove.value.length ? labelsToRemove.value : undefined,
    });
  }
}

const title = computed(() =>
  t("swarm.nodes.updateTitle", {
    count: props.nodes.length,
    names: props.labels.join(", "),
  }),
);

const roleOptions = computed(() => [
  { value: String(Types.NodeSpecRoleEnum.WORKER), label: t("swarm.role.worker") },
  { value: String(Types.NodeSpecRoleEnum.MANAGER), label: t("swarm.role.manager") },
]);

const availabilityOptions = computed(() => [
  { value: String(Types.NodeSpecAvailabilityEnum.ACTIVE), label: t("swarm.availability.active") },
  { value: String(Types.NodeSpecAvailabilityEnum.PAUSE), label: t("swarm.availability.pause") },
  { value: String(Types.NodeSpecAvailabilityEnum.DRAIN), label: t("swarm.availability.drain") },
]);

const isDisabled = computed(() => props.disabled || !canExecute.value || !props.nodes.length);
</script>

<template>
  <Button
    variant="secondary"
    :disabled="isDisabled"
    @click="open = true"
  >
    <slot>
      <Pencil :size="15" />
      {{ t("swarm.nodes.updateButton", { count: nodes.length }) }}
    </slot>
  </Button>

  <Modal v-model:open="open" :title="title" size="lg">
    <div class="update-node">
      <p v-if="props.nodes.length === 1 && inspect.isPending.value" class="ak-muted">
        {{ t("common.loading") }}
      </p>
      <template v-else>
        <FormField :label="t('swarm.nodes.role')">
          <SearchPicker
            :options="roleOptions"
            :model-value="role"
            clearable
            :placeholder="
              props.nodes.length === 1 && currentRole
                ? t('swarm.nodes.currentRole', { value: currentRole })
                : t('swarm.nodes.selectRole')
            "
            @update:model-value="role = $event"
          />
        </FormField>

        <FormField :label="t('swarm.nodes.availability')">
          <SearchPicker
            :options="availabilityOptions"
            :model-value="availability"
            clearable
            :placeholder="
              props.nodes.length === 1 && currentAvailability
                ? t('swarm.nodes.currentAvailability', { value: currentAvailability })
                : t('swarm.nodes.selectAvailability')
            "
            @update:model-value="availability = $event"
          />
        </FormField>

        <FormField :label="t('swarm.nodes.labelsToAdd')">
          <InputList v-model="labelsToAdd" placeholder="key=value" />
        </FormField>

        <FormField :label="t('swarm.nodes.labelsToRemove')">
          <InputList v-model="labelsToRemove" placeholder="key" />
        </FormField>

        <FormField v-if="currentLabels.length" :label="t('swarm.nodes.currentLabels')">
          <div class="update-node__labels">
            <span v-for="[key, value] in currentLabels" :key="key" class="update-node__label">
              {{ key }}={{ value }}
            </span>
          </div>
        </FormField>
      </template>
    </div>

    <template #footer>
      <Button variant="ghost" @click="open = false">{{ t("common.cancel") }}</Button>
      <Button variant="primary" :loading="isPending" :disabled="isDisabled" @click="onSubmit">
        {{ t("common.update") }}
      </Button>
    </template>
  </Modal>
</template>

<style scoped>
.update-node {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.update-node__labels {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.update-node__label {
  padding: 2px 8px;
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, monospace);
  font-size: 0.78rem;
  color: var(--text-2);
  background: var(--panel-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-4, 4px);
}
.ak-muted {
  color: var(--muted);
}
</style>
