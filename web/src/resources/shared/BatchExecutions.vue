<script lang="ts">
/**
 * The default component, also exported under its own name: the pages use
 * both `import X from` and `import { X } from`.
 */
export { default as BatchExecutions } from "./BatchExecutions.vue";
</script>

<script setup lang="ts">
/**
 * The "Execute" dropdown above a resource list, and the confirm dialog it
 * opens: every selected resource gets the request, and the dialog says up
 * front which ones Core would refuse (permission, a deleted resource).
 *
 * Ported from `komodo-main/ui/src/resources/batch-executions.tsx`.
 */
import { computed, ref } from "vue";
import { ChevronDown, Play, Trash2 } from "@/ui/ak-icons";
import { Types } from "@/api/komodo-client";
import type { UsableResource } from "@/lib/targets";
import { batchFailed, batchPermissionNeeded } from "@/lib/batch";
import { useInvalidate, useRead } from "@/lib/hooks";
import { toastWithTitle } from "@/lib/toast";
import { useI18n } from "@/i18n";
import { Button, ConfirmModal } from "@/ui";
import { useSelectedResources } from "./batch-state";
import { useBatchPreview, useBatchRequest } from "./batch-preview";

type Request = Types.ExecuteRequest["type"] | Types.WriteRequest["type"];

const props = withDefaults(
  defineProps<{
    type: UsableResource;
    /** The requests this type's menu offers, by their label. */
    executions: Array<{ request: Request; label: string }>;
  }>(),
  { executions: () => [] },
);

const { t } = useI18n();
const invalidate = useInvalidate();

const [selected, setSelected] = useSelectedResources(props.type);
const execution = ref<Request | undefined>(undefined);
const menuOpen = ref(false);

/** `ui_write_disabled` locks the writes for everyone, an admin too. */
const writeDisabledQuery = useRead("GetCoreInfo", {}, {}) as unknown as {
  data: { value?: { ui_write_disabled?: boolean } };
};
const writeDisabled = computed(
  () => !!writeDisabledQuery.data.value?.ui_write_disabled,
);

/** The requests the menu may offer at all. */
const offered = computed(() =>
  writeDisabled.value
    ? props.executions.filter(
        (item) => batchPermissionNeeded(item.request) !== "Write",
      )
    : props.executions,
);

const canDelete = computed(() => !writeDisabled.value);

const listEmpty = computed(() => !offered.value.length && !canDelete.value);

const preview = useBatchPreview(
  props.type,
  () => execution.value,
  selected,
);

const { mutateAsync: sendWrite } = useBatchRequest("Write");
const { mutateAsync: sendExecute } = useBatchRequest("Execute");

/** The execute / param key of the resource (`sync` for Resource Sync). */
function executeKey(type: UsableResource) {
  return type === "ResourceSync" ? "sync" : type.toLowerCase();
}

const isDelete = computed(() => execution.value?.startsWith("Delete") ?? false);
const harmless = computed(
  () =>
    execution.value?.startsWith("Refresh") ||
    execution.value?.startsWith("Check") ||
    false,
);

const actionLabel = computed(() => {
  const request = execution.value;
  if (!request) return "";
  const found = props.executions.find((item) => item.request === request);
  return found?.label ?? request;
});

/** Sends one request to one resource. */
function run(resource: string): Promise<unknown> {
  const key = executeKey(props.type);
  const request = execution.value;
  if (!request) return Promise.resolve(undefined);
  if (isDelete.value) return sendWrite(request, { id: resource });
  // `CommitSync` and the harmless refreshes are Writes, not Executes.
  if (harmless.value || request === "CommitSync") {
    return sendWrite(request, { [key]: resource });
  }
  return sendExecute(request, { [key]: resource });
}

async function confirm() {
  const request = execution.value;
  if (!request) return;
  const targets = [...selected.value];
  const results = await Promise.allSettled(targets.map(run));
  const failed = batchFailed(targets, results);

  if (failed.length) {
    toastWithTitle(
      `${actionLabel.value} · ${failed.length}/${targets.length}`,
      failed.join(", "),
      "error",
    );
  }

  if (isDelete.value) {
    // The deleted ones are gone; keep the ones whose delete failed.
    setSelected(failed);
  } else if (harmless.value) {
    // Refresh / Check write no Update, so the websocket stays quiet.
    invalidate([`List${props.type}s`], [`ListFull${props.type}s`]);
  }

  execution.value = undefined;
}

/** Drops the resources Core would refuse, keeping the rest. */
function deselectRefused() {
  const rest = selected.value.filter(
    (name) => !preview.value.refused.includes(name),
  );
  setSelected(rest);
  if (!rest.length) execution.value = undefined;
}

function choose(request: Request) {
  execution.value = request;
  menuOpen.value = false;
}
</script>

<template>
  <div v-if="!listEmpty" class="batch-executions">
    <Button
      variant="default"
      size="sm"
      :disabled="!selected.length"
      :aria-expanded="menuOpen"
      @click="menuOpen = !menuOpen"
    >
      <Play :size="14" />
      {{ t("resources.batchExecute", { defaultValue: "Execute" }) }}
      <ChevronDown :size="13" />
    </Button>

    <Transition name="ak-dropdown-pop">
      <div v-if="menuOpen" class="batch-executions-menu">
        <button
          v-for="item in offered"
          :key="item.request"
          type="button"
          class="batch-executions-item"
          @click="choose(item.request)"
        >
          {{ item.label }}
        </button>

        <template v-if="canDelete">
          <hr class="batch-executions-sep" />
          <button
            type="button"
            class="batch-executions-item danger"
            @click="choose(`Delete${type}` as Request)"
          >
            <Trash2 :size="13" />
            {{ t("common.delete") }}
          </button>
        </template>
      </div>
    </Transition>

    <ConfirmModal
      :open="!!execution"
      :title="actionLabel"
      :loading="false"
      :confirm-label="t('common.confirm')"
      :danger="isDelete"
      @update:open="execution = $event ? execution : undefined"
      @confirm="confirm"
    >
      <p class="ak-small">
        {{ t("resources.count", { count: selected.length, type: "" }) }}
      </p>

      <ul class="batch-executions-list">
        <li v-for="name in selected" :key="name">
          {{ name }}
          <span v-if="preview.refused.includes(name)" class="danger-text">
            · {{ t("permissions.noPermission") }}
          </span>
        </li>
      </ul>

      <div v-if="preview.refused.length" class="batch-executions-refused">
        <span class="ak-small danger-text">
          {{ t("permissions.noPermission") }}
        </span>
        <Button size="sm" variant="ghost" @click="deselectRefused">
          {{ t("common.clear") }}
        </Button>
      </div>

      <p v-if="!harmless && !isDelete" class="ak-small ak-muted">
        {{ t("common.unsavedChanges") }}
      </p>
    </ConfirmModal>
  </div>
</template>

<style scoped>
.batch-executions {
  position: relative;
  display: inline-flex;
}

.batch-executions-menu {
  position: absolute;
  z-index: 40;
  top: calc(100% + 6px);
  left: 0;
  min-width: 200px;
  padding: 6px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius);
  background: var(--panel);
  box-shadow: var(--shadow-pop, 0 12px 32px rgb(15 23 42 / 18%));
}

.batch-executions-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 9px;
  border: 0;
  border-radius: var(--radius-xs);
  background: transparent;
  color: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.batch-executions-item:hover {
  background: var(--hover);
}

.batch-executions-item.danger {
  color: var(--danger);
}

.batch-executions-sep {
  margin: 6px 0;
  border: 0;
  border-top: 1px solid var(--border);
}

.batch-executions-list {
  max-height: 220px;
  overflow: auto;
  margin: 8px 0;
  padding-left: 18px;
  font-size: 13px;
}

.batch-executions-refused {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.danger-text {
  color: var(--danger);
}
</style>
