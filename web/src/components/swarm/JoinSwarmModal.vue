<script setup lang="ts">
/**
 * Join Commands modal for a Swarm (manager / worker join tokens).
 *
 * Mirrors the `Info.Join` item of `komodo-main/ui/src/resources/swarm/index.tsx`:
 * the join tokens let any machine which reaches a manager join the swarm as a
 * manager, so Core only returns them with Write permission on the Swarm and
 * `InspectSwarm` additionally needs Inspect.
 */
import { computed, ref } from "vue";
import { UserPlus } from "@/ui/ak-icons";
import { Types } from "@/api/komodo-client";
import { usePermissions } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { Button, Modal } from "@/ui";
import JoinSwarmCommands from "@/components/swarm/JoinSwarmCommands.vue";

const props = defineProps<{ id: string }>();

const { t } = useI18n();
const permissions = usePermissions({ type: "Swarm", id: props.id });

const open = ref(false);
const canSeeJoin = computed(
  () => permissions.value.level === Types.PermissionLevel.Write,
);
const canInspect = computed(() => permissions.value.specificInspect);
</script>

<template>
  <Modal
    v-if="canSeeJoin"
    v-model:open="open"
    :title="t('swarm.join.title')"
    wide
  >
    <template #trigger>
      <Button
        :disabled="!canInspect"
        :title="canInspect ? undefined : t('swarm.join.needsInspect')"
      >
        <UserPlus :size="15" />
        {{ t("swarm.join.button") }}
      </Button>
    </template>
    <JoinSwarmCommands :id="id" />
    <div class="join-modal__footer">
      <Button variant="primary" @click="open = false">{{ t("common.close") }}</Button>
    </div>
  </Modal>
</template>

<style scoped>
.join-modal__footer {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 16px;
}
</style>
