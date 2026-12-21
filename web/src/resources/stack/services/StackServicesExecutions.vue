<script setup lang="ts">
/**
 * The "Execute" menu of a Compose Stack's services table: the batch of services
 * ticked in the table goes through one `docker compose` call, exactly like one
 * service page's buttons name their one service.
 *
 * Mirrors `komodo-main/ui/src/resources/stack/services-executions.tsx`. Core
 * takes no service list in Swarm mode (it deploys whole Stacks there), so the
 * table offers the menu only in Compose mode.
 */
import { computed, ref } from "vue";
import { useI18n } from "@/i18n";
import { useExecute } from "@/lib/hooks";
import { Button, ConfirmModal } from "@/ui";
import { mutationOptionsAfterActionState } from "../executions/use-execution";

/** The executions offered for a set of services. */
type ServicesExecution =
  | "DeployStack"
  | "PullStack"
  | "RestartStack"
  | "StartStack"
  | "StopStack"
  | "PauseStack"
  | "UnpauseStack";

const EXECUTIONS: ServicesExecution[] = [
  "DeployStack",
  "PullStack",
  "RestartStack",
  "StartStack",
  "StopStack",
  "PauseStack",
  "UnpauseStack",
];

const props = defineProps<{
  stackId: string;
  /** The ticked services' names. */
  selected: string[];
}>();

const { t } = useI18n();

const menuOpen = ref(false);
const execution = ref<ServicesExecution | undefined>(undefined);

const disabled = computed(() => props.selected.length === 0);

function label(key: ServicesExecution): string {
  return t(`stacks.executions.${key.charAt(0).toLowerCase()}${key.slice(1)}`);
}

function pick(key: ServicesExecution) {
  menuOpen.value = false;
  execution.value = key;
}

const { mutateAsync: execute, isPending } = useExecute(
  (execution.value ?? "DeployStack") as "DeployStack",
  mutationOptionsAfterActionState(),
);

const running = ref<ServicesExecution | undefined>(undefined);

async function confirm() {
  const key = execution.value;
  if (!key || !props.selected.length) return;
  running.value = key;
  execution.value = undefined;
  try {
    await execute({ stack: props.stackId, services: [...props.selected] } as never);
  } catch {
    // `useExecute` already toasted the failure.
  } finally {
    running.value = undefined;
  }
}
</script>

<template>
  <div class="stack-services-executions">
    <Button :disabled="disabled || isPending" :title="t('stacks.services.execute')" @click="menuOpen = !menuOpen">
      <template #icon-left>
        <svg class="ak-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M7 4l13 8-13 8V4z" />
        </svg>
      </template>
      {{ t("stacks.services.execute") }}
    </Button>

    <div v-if="menuOpen" class="stack-services-executions__menu ak-menu" role="menu">
      <button
        v-for="key in EXECUTIONS"
        :key="key"
        type="button"
        role="menuitem"
        class="ak-menu-item"
        :disabled="disabled"
        @click="pick(key)"
      >
        {{ label(key) }}
      </button>
      <div class="ak-menu-divider" />
      <button
        type="button"
        role="menuitem"
        class="ak-menu-item is-danger"
        :disabled="disabled"
        @click="pick('DestroyStack' as ServicesExecution)"
      >
        {{ t("stacks.executions.destroy") }}
      </button>
    </div>

    <ConfirmModal
      :open="execution !== undefined"
      :title="execution ? label(execution) : t('stacks.services.execute')"
      :confirm-label="execution ? label(execution) : t('common.confirm')"
      :danger="execution === ('DestroyStack' as ServicesExecution)"
      :loading="isPending"
      @update:open="execution = $event ? execution : undefined"
      @cancel="execution = undefined"
      @confirm="confirm"
    >
      <p>{{ t("stacks.services.batchConfirm", { count: selected.length }) }}</p>
      <ul class="stack-services-executions__list">
        <li v-for="service in selected" :key="service" class="ak-mono">{{ service }}</li>
      </ul>
    </ConfirmModal>
  </div>
</template>

<style scoped>
.stack-services-executions {
  position: relative;
  display: inline-flex;
}

.stack-services-executions__menu {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 30;
  min-width: 190px;
  padding: 4px;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.14);
}

.stack-services-executions__list {
  margin: 6px 0 0;
  padding-left: 18px;
  max-height: 220px;
  overflow: auto;
  color: var(--text-2);
  font-size: 12.5px;
}

</style>
