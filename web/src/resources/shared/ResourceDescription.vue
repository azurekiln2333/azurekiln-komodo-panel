<script lang="ts">
/**
 * The default component, also exported under its own name: the pages use
 * both `import X from` and `import { X } from`.
 */
export { default as ResourceDescription } from "./ResourceDescription.vue";
</script>

<script setup lang="ts">
/**
 * Inline editor for a resource's description: the header shows the first line
 * of it, a click opens the editor, and Save goes through `UpdateResourceMeta`.
 *
 * Ported from `komodo-main/ui/src/resources/description.tsx`.
 */
import { computed, ref, watch, type Ref } from "vue";
import type { UsableResource } from "@/lib/targets";
import { useInvalidate, usePermissions, useWrite } from "@/lib/hooks";
import { useI18n } from "@/i18n";
import { Button, Modal } from "@/ui";

const props = defineProps<{
  type: UsableResource;
  id: string;
  /** The resource's current description (from `Get<Type>`). */
  description?: string;
  disabled?: boolean;
}>();

const { t } = useI18n();
const invalidate = useInvalidate();

const permissions = usePermissions({ type: props.type, id: props.id });
const canWrite = computed(() => permissions.value.canWrite);

const editable = computed(() => !props.disabled && canWrite.value);

const open = ref(false);
const draft = ref("");

const { mutate: updateDescription, isPending } = useWrite(
  "UpdateResourceMeta",
  {
    onSuccess: () => {
      invalidate([`Get${props.type}`], [`List${props.type}s`]);
      open.value = false;
    },
  },
) as unknown as {
  mutate: (params: Record<string, unknown>) => void;
  isPending: Ref<boolean>;
};

watch(open, (isOpen) => {
  if (isOpen) draft.value = props.description ?? "";
});

/** The first line, or the "set description" hint. */
const preview = computed(() => {
  const first = (props.description ?? "").split("\n")[0]?.trim();
  return first || t("common.description");
});

const title = computed(() =>
  t("common.description"),
);

function save() {
  updateDescription({
    target: { type: props.type, id: props.id },
    description: draft.value,
  });
}
</script>

<template>
  <div class="resource-description">
    <button
      type="button"
      class="resource-description-target"
      :disabled="!editable"
      :title="editable ? t('common.edit') : undefined"
      @click="open = true"
    >
      <span class="resource-description-text" :class="{ 'is-empty': !description }">
        {{ preview }}
      </span>
    </button>

    <Modal
      :open="open"
      :title="title"
      @update:open="open = $event"
    >
      <label class="ak-field">
        <span class="ak-hint">{{ t("common.description") }}</span>
        <textarea
          v-model="draft"
          class="ak-textarea"
          rows="6"
          spellcheck="false"
          :placeholder="t('common.description')"
          autofocus
        />
      </label>

      <template #footer>
        <Button variant="ghost" @click="open = false">
          {{ t("common.cancel") }}
        </Button>
        <Button
          variant="primary"
          :disabled="isPending"
          @click="save"
        >
          {{ isPending ? t("common.saving") : t("common.save") }}
        </Button>
      </template>
    </Modal>
  </div>
</template>

<style scoped>
.resource-description {
  min-width: 0;
}

.resource-description-target {
  display: block;
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--panel);
  color: inherit;
  text-align: left;
  cursor: pointer;
}

.resource-description-target:disabled {
  cursor: default;
  opacity: 0.75;
}

.resource-description-target:hover:not(:disabled) {
  border-color: var(--border-strong);
}

.resource-description-text {
  display: block;
  overflow: hidden;
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.6;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.resource-description-text.is-empty {
  color: var(--faint);
}
</style>
