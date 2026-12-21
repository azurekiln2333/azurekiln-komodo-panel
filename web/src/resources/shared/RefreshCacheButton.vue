<script lang="ts">
/**
 * The default component, also exported under its own name: the pages use
 * both `import X from` and `import { X } from`.
 */
export { default as RefreshCacheButton } from "./RefreshCacheButton.vue";
</script>

<script setup lang="ts">
/**
 * The header's "Refresh" of a Stack / Build whose files come from the host
 * or a repo: Core reads them again now. Hidden for files defined in the UI
 * (nothing to read) and without Execute.
 *
 * Ported from `komodo-main/ui/src/resources/refresh-cache.tsx`.
 */
import { computed, type Ref } from "vue";
import { RefreshCw } from "@/ui/ak-icons";
import { useInvalidate, useListItem, usePermissions, useWrite } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { IconBtn } from "@/ui";
import type { UsableResource } from "@/lib/targets";

/** The resources whose header has a "Refresh", and its request. */
const REFRESH_REQUESTS = {
  Stack: "RefreshStackCache",
  Build: "RefreshBuildCache",
} as const;

const props = defineProps<{
  type: keyof typeof REFRESH_REQUESTS;
  id: string;
}>();

const { t } = useI18n();
const invalidate = useInvalidate();

const info = computed(
  () =>
    useListItem(props.type as UsableResource, props.id)?.info as
      | { files_on_host?: boolean; linked_repo?: string; repo?: string }
      | undefined,
);

const permissions = usePermissions({ type: props.type, id: props.id });
const canExecute = computed(() => permissions.value.canExecute);

const { mutate, isPending } = useWrite(
  REFRESH_REQUESTS[props.type] as never,
  {
    onSuccess: () => {
      if (props.type === "Stack") {
        invalidate(["ListStacks"], ["GetStack", { stack: props.id }]);
      } else {
        invalidate(["ListBuilds"], ["GetBuild", { build: props.id }]);
      }
    },
  },
) as unknown as {
  mutate: (params: Record<string, string>) => void;
  isPending: Ref<boolean>;
};

const visible = computed(
  () =>
    canExecute.value &&
    // Don't show for UI defined files: there is nothing to read.
    !!(
      info.value?.files_on_host ||
      info.value?.linked_repo ||
      info.value?.repo
    ),
);

function refresh() {
  mutate(props.type === "Stack" ? { stack: props.id } : { build: props.id });
}
</script>

<template>
  <IconBtn
    v-if="visible"
    :label="t('common.refresh')"
    size="sm"
    :disabled="isPending"
    @click="refresh"
  >
    <RefreshCw :size="14" :class="{ 'ak-spin': isPending }" />
  </IconBtn>
</template>
