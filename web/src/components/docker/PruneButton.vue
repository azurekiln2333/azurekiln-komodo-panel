<script setup lang="ts">
/**
 * "Prune <kind>" for a Server.
 *
 * Pruning runs on the Server, not on the client, and Core refuses it while
 * that Server is already pruning; the button reflects both through
 * `GetServerActionState`. Images / networks / buildx prune without a
 * confirmation in Komodo (they cannot delete running state), the rest
 * confirm with the Server name because they delete containers or volumes.
 */
import { computed, ref } from "vue";
import Button from "@/ui/Button.vue";
import ConfirmModal from "@/ui/ConfirmModal.vue";
import {
  useExecute,
  useInvalidateActionStateAfter,
  usePermissions,
  useRead,
} from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { useServer } from "@/resources/server";

type PruneKind =
  | "Containers"
  | "Networks"
  | "Images"
  | "Volumes"
  | "DockerBuilders"
  | "Buildx"
  | "System";

const props = defineProps<{ serverId: string; kind: PruneKind }>();

const { t } = useI18n();
const server = useServer(props.serverId);

const permissions = usePermissions({ type: "Server", id: props.serverId });
const canExecute = computed(() => permissions.value.canExecute);

const pruningKey = computed(() => {
  switch (props.kind) {
    case "Containers":
      return "pruning_containers";
    case "Networks":
      return "pruning_networks";
    case "Images":
      return "pruning_images";
    case "Volumes":
      return "pruning_volumes";
    case "DockerBuilders":
      return "pruning_builders";
    case "Buildx":
      return "pruning_buildx";
    case "System":
      return "pruning_system";
  }
});

const state = useRead(
  "GetServerActionState",
  () => ({ server: props.serverId }),
  { refetchInterval: 5_000 },
).data;

const busy = computed(
  () =>
    !!(state.value as Record<string, boolean> | undefined)?.[
      pruningKey.value
    ],
);

const { mutate, isPending } = useExecute(
  `Prune${props.kind}` as "PruneContainers",
  useInvalidateActionStateAfter("GetServerActionState") as never,
);

const pending = computed(() => isPending.value || busy.value);
const disabled = computed(() => !canExecute.value || pending.value);

const label = computed(() => {
  switch (props.kind) {
    case "Containers":
      return t("docker.pruneContainers");
    case "Networks":
      return t("docker.pruneNetworks");
    case "Images":
      return t("docker.pruneImages");
    case "Volumes":
      return t("docker.pruneVolumes");
    case "DockerBuilders":
      return t("docker.pruneBuilders");
    case "Buildx":
      return t("docker.pruneBuildx");
    case "System":
      return t("docker.pruneSystem");
  }
});

/** These delete data: confirm with the Server name first. */
const needsConfirm = computed(() =>
  props.kind === "Containers" ||
  props.kind === "Volumes" ||
  props.kind === "System",
);

const open = ref(false);

function run() {
  if (!needsConfirm.value) {
    mutate({ server: props.serverId } as never);
    return;
  }
  open.value = true;
}

function confirm() {
  mutate({ server: props.serverId } as never);
  open.value = false;
}
</script>

<template>
  <Button :disabled="disabled" :title="label" @click="run">
    <template #icon-left>
      <svg
        v-if="pending"
        class="ak-icon ak-spin"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.5"
        stroke-linecap="round"
        aria-hidden="true"
      >
        <path d="M21 12a9 9 0 1 1-6.2-8.56" />
      </svg>
      <svg
        v-else
        class="ak-icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
      </svg>
    </template>
    {{ label }}
  </Button>

  <ConfirmModal
    v-if="needsConfirm"
    v-model:open="open"
    :title="label"
    :message="
      t('docker.pruneConfirm', {
        kind: kind.toLowerCase(),
        server: server?.name ?? serverId,
      })
    "
    :confirm-label="label"
    :loading="pending"
    @confirm="confirm"
  />
</template>
