<script setup lang="ts">
/**
 * Remove a single Docker-level Swarm resource (Node / Stack / Service /
 * Config / Secret), then navigate back to the Swarm page.
 *
 * Mirrors `komodo-main/ui/src/components/swarm/remove.tsx`.
 */
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { Trash2 } from "lucide-vue-next";
import { useExecute, usePermissions, waitForUpdate, requestErrorMessage } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { useI18n } from "@/i18n";
import { Button, ConfirmModal } from "@/ui";

export type RemovableSwarmResourceType = "Node" | "Stack" | "Service" | "Config" | "Secret";

const props = withDefaults(
  defineProps<{
    swarmId: string;
    type: RemovableSwarmResourceType;
    resourceId: string;
    resourceName?: string;
    disabled?: boolean;
  }>(),
  {
    resourceName: undefined,
    disabled: false,
  },
);

const { t } = useI18n();
const router = useRouter();
const permissions = usePermissions({ type: "Swarm", id: props.swarmId });
const canExecute = computed(() => permissions.value.canExecute);

function typedRemove() {
  switch (props.type) {
    case "Node":
      return useExecute("RemoveSwarmNodes");
    case "Stack":
      return useExecute("RemoveSwarmStacks");
    case "Service":
      return useExecute("RemoveSwarmServices");
    case "Config":
      return useExecute("RemoveSwarmConfigs");
    case "Secret":
      return useExecute("RemoveSwarmSecrets");
  }
}
const { mutateAsync: remove, isPending } = typedRemove();
const waiting = ref(false);
const mounted = ref(true);

onMounted(() => {
  mounted.value = true;
});
onBeforeUnmount(() => {
  mounted.value = false;
});

function removeParams(): Record<string, unknown> {
  const swarm = props.swarmId;
  const id = props.resourceId;
  switch (props.type) {
    case "Node":
      return { swarm, nodes: [id] };
    case "Stack":
      return { swarm, stacks: [id], detach: false };
    case "Service":
      return { swarm, services: [id] };
    case "Config":
      return { swarm, configs: [id] };
    case "Secret":
      return { swarm, secrets: [id] };
  }
}

const noun = computed(() => t(`swarm.type.${props.type.toLowerCase()}`));
const confirmLabel = computed(() => props.resourceName ?? props.resourceId);
const isDisabled = computed(
  () => props.disabled || !canExecute.value || isPending.value || waiting.value,
);
const confirmOpen = ref(false);

async function onConfirm() {
  let update: unknown;
  try {
    // Params are validated by the typed request definitions; the generic
    // dispatch below is scoped to the single `RemoveSwarm<Type>s` call.
    update = await (remove as unknown as (p: Record<string, unknown>) => Promise<unknown>)(
      removeParams(),
    );
  } catch {
    // `useExecute` already surfaces the Core error.
    return;
  }
  if (!update) return;
  waiting.value = true;
  try {
    const done = await waitForUpdate(update as never);
    if (done.success) {
      if (mounted.value) {
        await router.push(`/swarms/${encodeURIComponent(props.swarmId)}`);
      }
    } else {
      void toast(t("swarm.remove.failed", { type: noun.value }), "error");
    }
  } catch (e) {
    void toast(t("swarm.remove.followFailed", { error: requestErrorMessage(e) }), "error");
  } finally {
    waiting.value = false;
  }
}
</script>

<template>
  <ConfirmModal
    v-model:open="confirmOpen"
    :title="t('swarm.remove.confirmTitle', { type: noun, name: confirmLabel })"
    :confirm-name="confirmLabel"
    :confirm-label="t('swarm.remove')"
    danger
    :loading="isPending || waiting"
    @confirm="onConfirm"
  />
  <Button variant="danger" :disabled="isDisabled" :loading="isPending || waiting" @click="confirmOpen = true">
    <Trash2 :size="15" />
    {{ t("swarm.remove") }}
  </Button>
</template>
