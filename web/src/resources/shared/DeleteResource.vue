<script lang="ts">
/**
 * The default component, also exported under its own name: the pages use
 * both `import X from` and `import { X } from`.
 */
export { default as DeleteResource } from "./DeleteResource.vue";
</script>

<script setup lang="ts">
/**
 * The delete dialog of a resource: the header's trash button opens a
 * confirm modal that requires the resource name to be typed.
 *
 * Ported from `komodo-main/ui/src/resources/delete.tsx` (the reference
 * renders a `ConfirmModal` with `confirmText={resource.name}`).
 */
import { computed, ref, type Ref } from "vue";
import { useRouter } from "vue-router";
import { Trash2 } from "@/ui/ak-icons";
import type { UsableResource } from "@/lib/targets";
import { usableResourcePath } from "@/lib/targets";
import { usePermissions, useRead, useWrite } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { ConfirmModal, IconBtn } from "@/ui";

const props = withDefaults(
  defineProps<{
    type: UsableResource;
    id: string;
    /** Compact icon button (default) or an explicit label button. */
    labeled?: boolean;
  }>(),
  { labeled: false },
);

const emit = defineEmits<{ (e: "deleted"): void }>();

const { t } = useI18n();
const router = useRouter();

const permissions = usePermissions({ type: props.type, id: props.id });
const canWrite = computed(() => permissions.value.canWrite);

const resourceQuery = useRead(
  `Get${props.type}` as never,
  { [`${props.type === "ResourceSync" ? "sync" : props.type.toLowerCase()}`]: props.id } as never,
) as unknown as { data: { value?: { name?: string } } };

const resource = computed(() => resourceQuery.data.value);

const { mutateAsync, isPending } = useWrite(`Delete${props.type}` as never, {
  onSuccess: () => {
    emit("deleted");
    void router.push(`/${usableResourcePath(props.type)}`);
  },
}) as unknown as {
  mutateAsync: (params: { id: string }) => Promise<unknown>;
  isPending: Ref<boolean>;
};

const open = ref(false);

const resourceName = computed(() => resource.value?.name ?? props.id);

const readableType = computed(() => t(`resources.types.${props.type}`));

function confirm() {
  void mutateAsync({ id: props.id });
}
</script>

<template>
  <span v-if="resource && canWrite" class="delete-resource">
    <slot name="trigger" :open="() => (open = true)">
      <IconBtn
        v-if="!labeled"
        :label="t('common.delete')"
        danger
        size="sm"
        @click="open = true"
      >
        <Trash2 :size="15" />
      </IconBtn>
      <button
        v-else
        type="button"
        class="ak-btn is-danger"
        @click="open = true"
      >
        <Trash2 :size="14" />
        {{ t("common.delete") }}
      </button>
    </slot>

    <ConfirmModal
      :open="open"
      :title="t('resources.deleteConfirmTitle', { type: readableType })"
      :confirm-name="resourceName"
      :loading="isPending"
      :confirm-label="t('common.delete')"
      @update:open="open = $event"
      @confirm="confirm"
    >
      <p>
        {{
          t("resources.deleteConfirmBody", {
            name: resourceName,
            type: readableType,
          })
        }}
      </p>
    </ConfirmModal>
  </span>
</template>

<style scoped>
.delete-resource {
  display: inline-flex;
  align-items: center;
  min-width: 0;
}
</style>
