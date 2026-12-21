<template>
  <button
    type="button"
    class="ak-btn is-ghost"
    :disabled="pending"
    :title="t('resources.build.executions.refresh')"
    @click="refresh"
  >
    ↻
  </button>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { useInvalidate, useListItem, usePermissions, useWrite } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { useResourceT } from "./use-resource-t";

/**
 * Re-reads the Build's source file (host or repo) now. Hidden for UI
 * defined builds (nothing to read) and without Execute.
 */
const props = defineProps<{ id: string }>();
const t = useResourceT();

const inv = useInvalidate();
type BuildListItemLite = {
  info?: { files_on_host?: boolean; linked_repo?: string; repo?: string };
};
const info = computed(
  () => (useListItem("Build", props.id) as BuildListItemLite | undefined)?.info,
);
const perms = usePermissions({ type: "Build", id: props.id }) as unknown as {
  canExecute?: boolean;
};
const { mutate, isPending } = useWrite("RefreshBuildCache", {
  onSuccess: () => {
    inv(["ListBuilds"], ["GetBuild", { build: props.id }]);
    toast(t("resources.build.executions.refreshed"), "success");
  },
});

const pending = isPending;

const visible = computed(
  () =>
    !!perms?.canExecute &&
    (!!info.value?.files_on_host ||
      !!info.value?.linked_repo ||
      !!info.value?.repo),
);

function refresh() {
  if (visible.value) mutate({ build: props.id });
}

defineExpose({ visible });
</script>
