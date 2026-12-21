<script setup lang="ts">
/**
 * "Copy resource" dialog (mounted from the Resource page actions).
 *
 * Asks for the new resource's name, calls the concrete `Copy<Type>` Write RPC
 * for the resource type, shows a toast and jumps to the created resource's
 * detail page `/:type/:newId`.
 *
 * Every `Copy*` request is written out as a literal `useWrite("Copy…")` call —
 * one per resource type — so the API coverage audit sees all eleven explicitly
 * (no dynamic template that would hide a missing verb).
 */
import { computed, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "@/i18n";
import { requestErrorMessage, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { usableResourcePath, type UsableResource } from "@/lib/targets";
import { Button, Modal } from "@/ui";

const props = withDefaults(
  defineProps<{
    /** Whether the dialog is open. */
    open: boolean;
    /** Resource type being copied. */
    type: UsableResource;
    /** Id (or name) of the resource to copy. */
    id: string;
    /** The existing resource's name, used for the default copy name. */
    name?: string;
    /** Initial value of the new-name field. */
    initialName?: string;
  }>(),
  { name: undefined, initialName: undefined },
);

const emit = defineEmits<{
  (e: "update:open", value: boolean): void;
  (e: "copied", id: string, name: string): void;
}>();

const { t } = useI18n();
const router = useRouter();

/** The new resource's name. */
const newName = ref("");

/** Clear the form each time the dialog opens. */
watch(
  () => props.open,
  (open) => {
    if (!open) return;
    newName.value = props.initialName ?? "";
  },
);

/** Path segment for a resource type (`resource-syncs` for ResourceSync). */
const typePath = computed(() => usableResourcePath(props.type));

/** Human readable type label (`Resource Sync`, `Stack`, …). */
const typeLabel = computed(() => t(`resources.types.${props.type}`));

/** The source resource's name, for the hint line and the default name. */
const sourceName = computed(() => props.name ?? props.id);

/** The name sent to Core: trimmed, falling back to a derived copy name. */
const copyName = computed(() => {
  const candidate = newName.value.trim();
  if (candidate) return candidate;
  return sourceName.value ? `${sourceName.value} copy` : "";
});

/** A single handler shared by every Copy* RPC: toast + navigate to the copy. */
function onCopySuccess(result: unknown) {
  const id = (result as { _id?: { $oid?: string } } | undefined)?._id?.$oid;
  const name = copyName.value;
  toast(
    t("resources.copy.copied", { type: typeLabel.value, name }),
    "success",
  );
  emit("update:open", false);
  emit("copied", id ?? "", name);
  if (id) {
    void router.push(`/${typePath.value}/${id}`);
  }
}

/** Every copy mutation behaves the same; only the RPC differs. */
function onCopyError(error: unknown) {
  toast(requestErrorMessage(error), "error");
}

const copySwarm = useWrite("CopySwarm", {
  onSuccess: onCopySuccess,
  onError: onCopyError,
  showErrorToast: false,
});
const copyServer = useWrite("CopyServer", {
  onSuccess: onCopySuccess,
  onError: onCopyError,
  showErrorToast: false,
});
const copyStack = useWrite("CopyStack", {
  onSuccess: onCopySuccess,
  onError: onCopyError,
  showErrorToast: false,
});
const copyDeployment = useWrite("CopyDeployment", {
  onSuccess: onCopySuccess,
  onError: onCopyError,
  showErrorToast: false,
});
const copyBuild = useWrite("CopyBuild", {
  onSuccess: onCopySuccess,
  onError: onCopyError,
  showErrorToast: false,
});
const copyRepo = useWrite("CopyRepo", {
  onSuccess: onCopySuccess,
  onError: onCopyError,
  showErrorToast: false,
});
const copyProcedure = useWrite("CopyProcedure", {
  onSuccess: onCopySuccess,
  onError: onCopyError,
  showErrorToast: false,
});
const copyAction = useWrite("CopyAction", {
  onSuccess: onCopySuccess,
  onError: onCopyError,
  showErrorToast: false,
});
const copyResourceSync = useWrite("CopyResourceSync", {
  onSuccess: onCopySuccess,
  onError: onCopyError,
  showErrorToast: false,
});
const copyBuilder = useWrite("CopyBuilder", {
  onSuccess: onCopySuccess,
  onError: onCopyError,
  showErrorToast: false,
});
const copyAlerter = useWrite("CopyAlerter", {
  onSuccess: onCopySuccess,
  onError: onCopyError,
  showErrorToast: false,
});

/** The pending state of every Copy* mutation (only one is in flight). */
const pending = computed(
  () =>
    copySwarm.isPending.value ||
    copyServer.isPending.value ||
    copyStack.isPending.value ||
    copyDeployment.isPending.value ||
    copyBuild.isPending.value ||
    copyRepo.isPending.value ||
    copyProcedure.isPending.value ||
    copyAction.isPending.value ||
    copyResourceSync.isPending.value ||
    copyBuilder.isPending.value ||
    copyAlerter.isPending.value,
);

/** Dispatch the copy to the concrete RPC of the resource type. */
function submitCopy() {
  const name = copyName.value;
  if (!name || pending.value) return;
  const id = props.id;
  switch (props.type) {
    case "Swarm":
      copySwarm.mutate({ name, id });
      break;
    case "Server":
      copyServer.mutate({ name, id });
      break;
    case "Stack":
      copyStack.mutate({ name, id });
      break;
    case "Deployment":
      copyDeployment.mutate({ name, id });
      break;
    case "Build":
      copyBuild.mutate({ name, id });
      break;
    case "Repo":
      copyRepo.mutate({ name, id });
      break;
    case "Procedure":
      copyProcedure.mutate({ name, id });
      break;
    case "Action":
      copyAction.mutate({ name, id });
      break;
    case "ResourceSync":
      copyResourceSync.mutate({ name, id });
      break;
    case "Builder":
      copyBuilder.mutate({ name, id });
      break;
    case "Alerter":
      copyAlerter.mutate({ name, id });
      break;
  }
}

function close() {
  emit("update:open", false);
}
</script>

<template>
  <Modal
    :open="open"
    :title="t('resources.copy.title', { type: typeLabel })"
    narrow
    @update:open="emit('update:open', $event)"
  >
    <div class="copy-modal">
      <p class="copy-modal-hint ak-small ak-muted">
        {{ t("resources.copy.hint", { type: typeLabel, name: sourceName }) }}
      </p>

      <label class="ak-field">
        <span>{{ t("resources.copy.newName") }}</span>
        <input
          v-model="newName"
          class="ak-input"
          type="text"
          autocomplete="off"
          spellcheck="false"
          :placeholder="sourceName ? `${sourceName} copy` : t('common.name')"
          :aria-label="t('resources.copy.newName')"
          autofocus
          @keydown.enter.prevent="submitCopy"
        />
      </label>
    </div>

    <template #footer>
      <Button
        variant="secondary"
        :disabled="pending"
        @click="close"
      >
        {{ t("common.cancel") }}
      </Button>
      <Button
        variant="primary"
        :loading="pending"
        :disabled="pending || !copyName"
        @click="submitCopy"
      >
        {{ t("common.copy") }}
      </Button>
    </template>
  </Modal>
</template>

<style scoped>
.copy-modal {
  display: grid;
  gap: 14px;
  min-width: 0;
}

.copy-modal-hint {
  line-height: 1.6;
  overflow-wrap: anywhere;
}

.copy-modal :deep(.ak-field > span) {
  display: block;
  margin-bottom: 4px;
  color: var(--text-2);
  font-size: 12.5px;
  font-weight: 600;
}
</style>
